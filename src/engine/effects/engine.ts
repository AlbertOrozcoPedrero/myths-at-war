/**
 * Runs abilities written in the effect language (./types.ts).
 *
 * The same machinery runs card abilities, design cards played from the hand
 * and events revealed in an oracle: costs first (every chosen cost target is
 * picked before anything is paid, so it can be cancelled), then effects in
 * order. Whenever a step needs a choice, the engine stores a PendingChoice and
 * stops; the answer (choose / chooseOption) continues from there.
 * All functions here work on an already-cloned state.
 */
import { CONFIG } from '../../config';
import { shuffle } from '../rng';
import {
  attackOf,
  capGain,
  characterDef,
  costOf,
  defOf,
  equipmentStat,
  equipProblem,
  gainReserve,
  hasStatic,
  hasTrait,
  isGod,
  activeStatics,
  isSilenced,
  locate,
  maxPowerOf,
  rulesOf,
  traitsOf,
} from '../selectors';
import type { CardDef, GameState, PlayerId, Resolving, ResolveStep } from '../types';
import type { AbilityDef, AbilityTiming, Amount, CardFilter, Condition, Cost, Effect, PlayerRef, Target } from './types';

interface Ctx {
  controller: PlayerId;
  source: string;
  timing: AbilityTiming;
  vars: Record<string, string[]>;
  nums: Record<string, number>;
}

const otherPlayer = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
/** The players a player reference means; `each` = both, you first. */
const playersOf = (ctx: Ctx, ref: PlayerRef): PlayerId[] =>
  ref === 'you' ? [ctx.controller] : ref === 'opponent' ? [otherPlayer(ctx.controller)] : [ctx.controller, otherPlayer(ctx.controller)];
const usageKey = (card: string, ability: number) => `${card}:${ability}`;
const SPLIT = '__split';
const DISTRIBUTE = '__distribute';
const CHOICE = '__choice';
const NUMBER = '__number';
const PAYER = 'payer';
const TRAIT = '__trait';
const NAME = '__name';
const PEEK = '__peek';
const AKHET = '__akhet';
const REORDER = '__reorder';
const LOOK = '__look';
const PICK_ABILITY = '__ability';
const ARMY = '__army';
/** Copied abilities use indexes from here on. */
export const GAINED = 100;
const REMOVED = '_removed';
/** Fields of a step that can hold a target. */
/** In the order they are asked: "from" before "to" (copy this onto that). */
const TARGET_KEYS = ['from', 'equipment', 'card', 'target', 'to', 'oracle'] as const;
const ALL_KINDS: CardDef['kind'][] = ['character', 'resource', 'equipment', 'action', 'event', 'pantheon'];

/**
 * The full ability at an index. Design cards (kind "action") also get their printed cost:
 * INFLUENCE actions pay from the reserve, CONFRONTATION actions are paid by
 * one of your fighters (the payer), ENVIRONMENT ones split among your fighters.
 */
export function abilityAt(state: GameState, card: string, index: number): AbilityDef | null {
  if (index >= GAINED) {
    const g = (state.gained ?? [])[index - GAINED];
    return g && g.card === card ? (defOf(state, g.from).effects?.[g.index] ?? null) : null;
  }
  const d = defOf(state, card);
  let ability = d.effects?.[index] ?? null;
  // Konibori: this turn its INFLUENCE abilities are CONFRONTATION abilities.
  if (ability && ability.timing === 'influence' && (state.timingSwaps ?? []).includes(card)) ability = { ...ability, timing: 'confrontation' };
  if (!ability || d.kind !== 'action') return ability;
  const printed: Cost[] = [];
  if (d.timing === 'influence') {
    if (d.cost > 0) printed.push({ type: 'reserve', amount: d.cost });
  } else if (d.traits.includes('ENVIRONMENT')) {
    printed.push({ type: 'split', amount: d.cost });
  } else {
    const filter: CardFilter = { zones: ['battlefield'], ...ability.payer, who: 'you' };
    printed.push({ type: 'removePower', amount: d.cost, target: { choose: filter, prompt: `Who plays ${d.name}?`, as: PAYER } });
  }
  return { ...ability, costs: [...printed, ...ability.costs] };
}

/** Every ability index a card can use: printed ones plus abilities copied this turn. */
export function abilityIndexes(state: GameState, card: string): number[] {
  const out: number[] = [];
  (defOf(state, card).effects ?? []).forEach((e, i) => e && out.push(i));
  (state.gained ?? []).forEach((g, i) => g.card === card && out.push(GAINED + i));
  return out;
}

function carrierOf(state: GameState, id: string): string | null {
  const loc = locate(state, id);
  return loc.zone === 'attached' ? loc.carrier : null;
}

// ---------------------------------------------------------------------------
// Filters and targets
// ---------------------------------------------------------------------------

/**
 * Every card that could be a target: cards in play and their attachments, oracle tops,
 * gods and design discards, and hands (a filter only lets you pick from your own).
 */
function targetableCards(state: GameState): string[] {
  const ids: string[] = [];
  for (const pl of state.players) {
    for (const id of [...pl.pantheon, ...pl.battlefield]) ids.push(id, ...state.cards[id].attachments);
    for (const o of pl.oracles) if (o.cards[0]) ids.push(o.cards[0]);
    ids.push(...pl.godsDiscard, ...pl.designDiscard, ...pl.hand);
  }
  return ids;
}

/** The player whose zone the card is in (its controller), or its owner if it is nowhere. */
function holderOf(state: GameState, id: string): PlayerId {
  const loc = locate(state, id);
  return loc.zone === 'none' ? state.cards[id].owner : loc.owner;
}

const slotOf = (state: GameState, a: string) => {
  const ad = defOf(state, a);
  return ad.kind === 'equipment' ? (ad.summon ? 'summon' : ad.slot) : null;
};

export function matches(state: GameState, ctx: Ctx, id: string, f: CardFilter, anyZone = false): boolean {
  const c = state.cards[id];
  if (!c) return false;
  const d: CardDef = defOf(state, id);
  const who = f.who ?? 'any';
  const holder = holderOf(state, id);
  if (who === 'you' && holder !== ctx.controller) return false;
  if (who === 'enemy' && holder === ctx.controller) return false;

  let loc = locate(state, id);
  if (loc.zone === 'attached') loc = locate(state, loc.carrier); // equipment is where its carrier is
  const hidden = loc.zone === 'oracle' && !state.players[loc.owner].oracles[loc.oracle].revealed;
  const zones = f.zones ?? (ctx.timing === 'confrontation' ? ['battlefield'] : ['pantheon', 'battlefield']);
  const inZone = anyZone || zones.some((z) => {
    if (z === 'oracle') return loc.zone === 'oracle' && loc.top && !hidden;
    if (z === 'oracleHidden') return loc.zone === 'oracle' && loc.top && hidden;
    if (z === 'discard') return loc.zone === 'godsDiscard';
    if (z === 'hand') return loc.zone === 'hand' && loc.owner === ctx.controller && id !== ctx.source;
    return loc.zone === z;
  });
  if (!inZone) return false;
  if (hidden) return true; // nothing is known about a face-down card

  const kinds = f.kinds ?? ['character'];
  if (!(kinds as string[]).includes(d.kind)) return false;
  if (f.name && d.name.toUpperCase() !== f.name.toUpperCase()) return false;
  if (f.traits && !f.traits.some((t) => hasTrait(state, id, t))) return false;
  if (f.withoutTraits && f.withoutTraits.some((t) => hasTrait(state, id, t))) return false;
  if (f.mythology && d.mythology !== f.mythology) return false;
  if (f.yourMythology && d.mythology !== state.players[ctx.controller].mythology) return false;
  if (f.god !== undefined && isGod(state, id) !== f.god) return false;
  if (f.mortal !== undefined && (d.kind === 'character' && !isGod(state, id)) !== f.mortal) return false;
  if (f.tired !== undefined && c.tired !== f.tired) return false;
  if (f.token !== undefined && !!d.token !== f.token) return false;
  if (f.maxCost !== undefined && !('cost' in d && d.cost <= amountOf(state, ctx, f.maxCost))) return false;
  if (f.minCost !== undefined && !('cost' in d && d.cost >= f.minCost)) return false;
  if (f.summon !== undefined && !(d.kind === 'equipment' && !!d.summon === f.summon)) return false;
  if (f.otherMythologyThan) {
    const o = ctx.vars[f.otherMythologyThan]?.[0];
    if (o && defOf(state, o).mythology === d.mythology) return false;
  }
  if (f.holderHasAsManyOracles && state.players[holder].oracles.length < state.players[ctx.controller].oracles.length) return false;
  if (f.minPower !== undefined && c.power < f.minPower) return false;
  if (f.powerAtMost !== undefined && c.power > amountOf(state, ctx, f.powerAtMost)) return false;
  if (f.maxMaxPower !== undefined && !(characterDef(state, id) && maxPowerOf(state, id) <= amountOf(state, ctx, f.maxMaxPower)))
    return false;
  if (f.drained !== undefined && (c.power === 0) !== f.drained) return false;
  if (f.moreThanHalfMax && !(characterDef(state, id) && c.power * 2 > maxPowerOf(state, id))) return false;
  if (f.foughtThisTurn !== undefined && state.fought.includes(id) !== f.foughtThisTurn) return false;
  if (f.hasAbility && !(d.effects ?? []).some(Boolean)) return false;
  if (f.not && f.not.some((v) => (v === 'self' ? id === ctx.source : ctx.vars[v]?.includes(id)))) return false;
  if (f.maxPowerVs) {
    const other = 'var' in f.maxPowerVs ? ctx.vars[f.maxPowerVs.var]?.[0] : fixedTargets(state, ctx, { ref: f.maxPowerVs.ref })?.[0];
    if (other) {
      const [mine, theirs] = [maxPowerOf(state, id), maxPowerOf(state, other)];
      const cmp = f.maxPowerVs.cmp;
      if (cmp === 'lt' ? mine >= theirs : cmp === 'le' ? mine > theirs : mine !== theirs) return false;
    }
  }
  if (f.freeSlot && c.attachments.some((a) => slotOf(state, a) === f.freeSlot)) return false;
  if (f.carries && !c.attachments.some((a) => slotOf(state, a) === f.carries)) return false;
  if (f.slot && slotOf(state, id) !== f.slot) return false;
  if (f.on) {
    const carrier = fixedTargets(state, ctx, f.on)?.[0];
    if (!carrier || !state.cards[carrier]?.attachments.includes(id)) return false;
  }
  return true;
}

/** Works out a number: printed, counted, chosen or remembered. Counting is from the controller's side. */
export function amountOf(state: GameState, ctx: Ctx, a: Amount): number {
  if (typeof a === 'number') return a;
  const cap = (n: number) => Math.max(0, 'max' in a && a.max !== undefined ? Math.min(n, a.max) : n);
  if ('count' in a) return cap(candidates(state, ctx, a.count).length);
  if ('countVar' in a) return cap(ctx.vars[a.countVar]?.length ?? 0);
  if ('removed' in a) return cap(ctx.nums[REMOVED] ?? 0);
  if ('number' in a) return (a.negate ? -1 : 1) * (ctx.nums[a.number] ?? 0);
  if ('oracles' in a) return state.players[ctx.controller].oracles.length;
  if ('lead' in a) {
    const mine = candidates(state, ctx, { ...a.lead, who: 'you' }).length;
    const theirs = candidates(state, ctx, { ...a.lead, who: 'enemy' }).length;
    return Math.max(0, mine - theirs);
  }
  if ('distinctTraits' in a) {
    const ids = candidates(state, ctx, a.distinctTraits);
    return a.among.filter((t) => ids.some((id) => hasTrait(state, id, t))).length;
  }
  const id = fixedTargets(state, ctx, a.of)?.[0];
  if (!id || !state.cards[id]) return 0;
  const d = defOf(state, id);
  const n =
    a.stat === 'power'
      ? state.cards[id].power
      : a.stat === 'maxPower'
        ? maxPowerOf(state, id)
        : a.stat === 'attack'
          ? d.kind === 'equipment'
            ? equipmentStat(state, id, 'attack')
            : attackOf(state, id)
          : 'cost' in d
            ? d.cost
            : 0;
  return cap(a.half ? Math.floor(n / 2) : n);
}

function testCondition(state: GameState, ctx: Ctx, c: Condition): boolean {
  if ('amount' in c) return amountOf(state, ctx, c.amount) >= c.atLeast;
  const id = fixedTargets(state, ctx, c.card)?.[0];
  return !!id && matches(state, ctx, id, c.filter);
}

export function candidates(state: GameState, ctx: Ctx, f: CardFilter): string[] {
  return targetableCards(state).filter((id) => matches(state, ctx, id, f));
}

const allKinds = (f: CardFilter): CardFilter => ({ kinds: ALL_KINDS, ...f });

/** Cards a player may pick: The Cats of Ulthar's character can't be chosen this turn. */
export function choosable(state: GameState, ctx: Ctx, f: CardFilter): string[] {
  return candidates(state, ctx, f).filter((id) => !(state.untargetable ?? []).includes(id));
}

/** Cards a fixed target points to (self, carrier, payer, a variable or "all"). Null if it needs a choice. */
function fixedTargets(state: GameState, ctx: Ctx, t: Target): string[] | null {
  if ('ref' in t) {
    if (t.ref === 'self') return [ctx.source];
    if (t.ref === 'payer') return ctx.vars[PAYER] ?? [];
    if (t.ref === 'enemyPantheon') return [state.players[otherPlayer(ctx.controller)].pantheonId];
    const carrier = carrierOf(state, ctx.source);
    return carrier ? [carrier] : [];
  }
  if ('var' in t) return ctx.vars[t.var] ?? [];
  if ('all' in t) return candidates(state, ctx, t.all);
  return t.as && ctx.vars[t.as] ? ctx.vars[t.as] : null;
}

/** A cost's own target, with the implicit condition that makes it payable. */
function costChoiceFilter(state: GameState, ctx: Ctx, cost: Cost): CardFilter | null {
  if (!('target' in cost) || !('choose' in cost.target)) return null;
  const f = cost.target.choose;
  switch (cost.type) {
    case 'tire':
      return { ...f, tired: false };
    case 'removePower':
      return { ...f, minPower: amountOf(state, ctx, cost.amount) };
    case 'discard':
      return allKinds({ zones: ['hand'], ...f });
    case 'moveToPantheon':
      return { zones: ['battlefield'], ...f };
    default:
      return f;
  }
}

/** The targets a step uses, by field name. */
function targetsOf(step: Cost | Effect): [string, Target][] {
  const out: [string, Target][] = [];
  for (const k of TARGET_KEYS) {
    const v = (step as Record<string, unknown>)[k];
    if (v && typeof v === 'object') out.push([k, v as Target]);
  }
  return out;
}

/** Your fighters that can still give 1 POWER to a split cost. */
function splitOptions(state: GameState, ctx: Ctx, picks: string[]): string[] {
  return state.players[ctx.controller].battlefield.filter((id) => state.cards[id].power > picks.filter((p) => p === id).length);
}

// ---------------------------------------------------------------------------
// Can it be used?
// ---------------------------------------------------------------------------

function canPay(state: GameState, ctx: Ctx, cost: Cost): boolean {
  if (cost.type === 'reserve') return state.players[ctx.controller].reserve >= cost.amount;
  if (cost.type === 'split') {
    const fighters = state.players[ctx.controller].battlefield;
    return fighters.length > 0 && fighters.reduce((sum, id) => sum + state.cards[id].power, 0) >= cost.amount;
  }
  if ('ref' in cost.target && cost.target.ref === 'payer' && !ctx.vars[PAYER]) return true; // checked by the payer filter
  if ('var' in cost.target && !ctx.vars[cost.target.var]) return true; // a card picked by an earlier cost
  const filter = costChoiceFilter(state, ctx, cost);
  if (filter) {
    const min = 'choose' in cost.target ? (cost.target.min ?? 1) : 1;
    return choosable(state, ctx, filter).length >= min;
  }
  const ids = fixedTargets(state, ctx, cost.target) ?? [];
  if (ids.length === 0) return false;
  if (cost.type === 'tire') return ids.every((id) => !state.cards[id].tired);
  if (cost.type === 'removePower') return ids.every((id) => state.cards[id].power >= amountOf(state, ctx, cost.amount));
  return true;
}

/** Costs and targets check shared by abilities, design cards and events. */
function costsAndTargetsProblem(state: GameState, ctx: Ctx, ability: AbilityDef): string | null {
  for (const cost of ability.costs) if (!canPay(state, ctx, cost)) return "Can't pay the cost";
  for (const e of ability.effects) {
    for (const [, t] of targetsOf(e))
      if ('choose' in t && t.min !== 0 && choosable(state, ctx, t.choose).length === 0) return 'No valid target';
    if (e.type === 'searchEquip') {
      const found = findInDesignDeck(state, ctx.controller, e.name);
      if (!found) return `No ${e.name} in your design deck`;
      const target = (fixedTargets(state, ctx, e.target) ?? [])[0];
      const problem = target ? equipProblem(state, found, target) : null;
      if (problem) return problem;
    }
  }
  return null;
}

/** Returns why the ability of a card in play can't be used now, or null. */
export function abilityProblem(state: GameState, player: PlayerId, card: string, index: number): string | null {
  const ability = abilityAt(state, card, index);
  if (!ability) return 'That ability is not available yet';
  if (defOf(state, card).kind === 'action' || ability.timing === 'reveal') return 'Not an ability you can use';
  if (state.pending || state.resolving) return 'Finish the current choice first';
  if (state.phase !== ability.timing) return `Only during ${ability.timing}`;
  if (state.priority !== player) return 'Not your turn to act';

  const loc = locate(state, card);
  const inPlay = loc.zone === 'pantheonCard' || loc.zone === 'pantheon' || loc.zone === 'battlefield' || loc.zone === 'attached';
  const owner = inPlay || (ability.fromDiscard && loc.zone === 'godsDiscard') ? loc.owner : null;
  if (owner !== player) return 'Only your cards in play can use abilities';
  if (state.cards[card].tired && !ability.whileTired) return 'Card is tired';
  const silence = silenceProblem(state, card, index);
  if (silence) return silence;

  // CONFRONTATION abilities of characters work only while fighting (equipment follows its carrier).
  if (ability.timing === 'confrontation') {
    const user = loc.zone === 'attached' ? loc.carrier : card;
    if (characterDef(state, user) && !ability.fromPantheon && !state.players[player].battlefield.includes(user)) return 'Only while fighting';
  }

  const uses = state.used[usageKey(card, index)] ?? 0;
  if (uses >= (ability.usesPerTurn ?? 1)) return 'Already used this turn';

  const full = { ...ability, costs: [...actionTax(state, player), ...ability.costs] };
  return costsAndTargetsProblem(state, { controller: player, source: card, timing: ability.timing, vars: {}, nums: {} }, full);
}

/** Why the extra costs for an action (Jason's Ships, Chicomecoatl, Eclipse) can't be paid now, or null. */
export function taxProblem(state: GameState, player: PlayerId, card: string): string | null {
  const ctx: Ctx = { controller: player, source: card, timing: state.phase === 'confrontation' ? 'confrontation' : 'influence', vars: {}, nums: {} };
  return actionTax(state, player).every((c) => canPay(state, ctx, c)) ? null : "Can't pay the extra cost";
}

/**
 * Meditate, equip or assign. With extra costs in force they are paid first
 * (a choice may be needed); otherwise the move happens right away.
 */
export function startMove(s: GameState, player: PlayerId, move: 'meditate' | 'equip' | 'assign', card: string, target?: string): 'done' | 'waiting' {
  const effect: Effect = { type: 'playerMove', move, card, target };
  const tax = actionTax(s, player);
  if (tax.length === 0) {
    apply(s, { controller: player, source: card, timing: 'influence', vars: {}, nums: {} }, effect);
    return 'done';
  }
  s.log.push(`P${player} pays the extra cost`);
  s.resolving = {
    controller: player,
    source: card,
    ability: -1,
    steps: [...tax.map((cost) => ({ kind: 'cost' as const, cost })), { kind: 'effect' as const, effect }],
    choosingCosts: true,
    vars: {},
    nums: {},
    then: 'alternate',
  };
  return advance(s);
}

/** Why a card's abilities can't be used because of a cancel or a lasting rule. */
function silenceProblem(state: GameState, card: string, index: number): string | null {
  if (isSilenced(state, card)) return 'Its abilities are cancelled';
  const loc = locate(state, card);
  if (index < GAINED && loc.zone !== 'attached' && loc.zone !== 'none') {
    const pulque = state.cards[card].attachments.some((a) => !isSilenced(state, a) && hasStatic(state, a, 'silenceCarrier'));
    if (pulque) return "Can't use its printed abilities";
  }
  const neutral: Ctx = { controller: loc.zone === 'none' ? 0 : loc.owner, source: '', timing: 'influence', vars: {}, nums: {} };
  for (const r of rulesOf(state, 'noAbilities')) {
    if (r.rule.pantheon && loc.zone === 'pantheonCard') return 'Pantheon abilities are blocked this turn';
    const f = r.rule.filter;
    if (f && loc.zone !== 'pantheonCard' && matches(state, neutral, card, { zones: ['pantheon', 'battlefield'], kinds: ALL_KINDS, ...f }))
      return 'Those abilities are blocked this turn';
  }
  return null;
}

/** Returns why a design card in your hand can't be played now, or null. */
export function playProblem(state: GameState, player: PlayerId, card: string): string | null {
  if (!state.players[player].hand.includes(card)) return 'Card is not in your hand';
  const d = defOf(state, card);
  if (d.kind !== 'action') return 'Not a design card you can play';
  const ability = abilityAt(state, card, 0);
  if (!ability) return 'That card is not playable yet';
  if (ability.unplayable) return 'No effect in a 1-vs-1 game';
  if (ability.movesFighters && rulesOf(state, 'noBattlefieldMoves').length > 0) return 'No more moves to or from the battlefield this turn';
  if (isSilenced(state, card)) return 'Cards with that name are cancelled';
  if (state.phase !== d.timing) return `Only during ${d.timing}`;
  if (state.priority !== player) return 'Not your turn to act';
  if (d.timing === 'confrontation' && state.players[player].battlefield.length === 0) return 'You need a fighter to play it';
  const full = { ...ability, costs: [...actionTax(state, player), ...ability.costs] };
  return costsAndTargetsProblem(state, { controller: player, source: card, timing: d.timing, vars: {}, nums: {} }, full);
}

// ---------------------------------------------------------------------------
// Resolving
// ---------------------------------------------------------------------------

/**
 * Extra costs for any action now, except passing (Jason's Ships, Chicomecoatl, Eclipse):
 * 1 POWER from the reserve or from one of your characters.
 */
function actionTax(state: GameState, player: PlayerId): Cost[] {
  const out: Cost[] = [];
  for (const r of rulesOf(state, 'actionTax')) {
    if (r.rule.phase !== state.phase) continue;
    if (r.rule.who === 'opponent' && r.owner === player) continue;
    if (r.rule.pay === 'reserve') out.push({ type: 'reserve', amount: 1 });
    else out.push({ type: 'removePower', amount: 1, target: { choose: { who: 'you', zones: ['pantheon', 'battlefield'] }, prompt: 'Pay 1 POWER for the extra cost' } });
  }
  return out;
}

function begin(s: GameState, player: PlayerId, card: string, index: number, then: Resolving['then'], extra: Cost[] = []): 'done' | 'waiting' {
  const ability = abilityAt(s, card, index)!;
  s.resolving = {
    controller: player,
    source: card,
    ability: index,
    steps: [
      ...[...extra, ...ability.costs].map((cost) => ({ kind: 'cost' as const, cost: cloneJson(cost) })),
      ...ability.effects.map((effect) => ({ kind: 'effect' as const, effect: cloneJson(effect) })),
    ],
    choosingCosts: true,
    vars: {},
    nums: {},
    then,
  };
  return advance(s);
}

/** Uses an ability of a card in play. */
export function startAbility(s: GameState, player: PlayerId, card: string, index: number): 'done' | 'waiting' {
  const key = usageKey(card, index);
  s.used[key] = (s.used[key] ?? 0) + 1;
  s.log.push(`P${player} uses ${defOf(s, card).name}`);
  return begin(s, player, card, index, 'alternate', actionTax(s, player));
}

/** Plays a design card from the hand. It stays in the hand until it resolves (so cancelling keeps it). */
export function startPlayCard(s: GameState, player: PlayerId, card: string): 'done' | 'waiting' {
  s.log.push(`P${player} plays ${defOf(s, card).name}`);
  return begin(s, player, card, 0, 'alternate', actionTax(s, player));
}

/** Resolves an event revealed in an oracle (or waiting for "after revealing"). Its owner makes the choices. */
export function startEvent(s: GameState, player: PlayerId, card: string): 'done' | 'waiting' {
  s.log.push(`${defOf(s, card).name} resolves`);
  const ability = abilityAt(s, card, 0);
  if (!ability) return 'done';
  return begin(s, player, card, 0, 'reveal');
}

/** Runs an ability for the battle winner (BATTLE actions), then the battle finishes. */
export function startBattleStep(s: GameState, player: PlayerId, source: string, effects: Effect[]): 'done' | 'waiting' {
  s.resolving = {
    controller: player,
    source,
    ability: 0,
    steps: effects.map((effect) => ({ kind: 'effect' as const, effect: cloneJson(effect) })),
    choosingCosts: false,
    vars: {},
    nums: {},
    then: 'battle',
  };
  return advance(s);
}

const cloneJson = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** The context for one step: an event revealed mid-ability or a borrowed ability has its own source and controller. */
const stepCtx = (base: Ctx, step: ResolveStep): Ctx =>
  step.kind === 'effect' && (step.source || step.controller !== undefined)
    ? { ...base, source: step.source ?? base.source, controller: step.controller ?? base.controller }
    : base;

const ctxOf = (s: GameState): Ctx => {
  const r = s.resolving!;
  const ability = abilityAt(s, r.source, r.ability);
  const timing: AbilityTiming = r.then === 'battle' ? 'confrontation' : (ability?.timing ?? 'influence');
  return { controller: r.controller, source: r.source, timing, vars: r.vars, nums: (r.nums ??= {}) };
};

/**
 * Asks a player to pick cards for one target field of a step, then rewrites the
 * target to point at the answer. "Up to" targets can be answered with none.
 */
function ask(s: GameState, ctx: Ctx, step: object, key: string, options: string[], cancellable: boolean) {
  const holder = step as Record<string, Target>;
  const t = holder[key] as Extract<Target, { choose: CardFilter }>;
  const into = t.as ?? `_choice${s.nextId++}`;
  const max = Math.min(t.max ?? 1, options.length);
  const min = Math.min(t.min ?? 1, max);
  const player = t.by === 'opponent' ? otherPlayer(ctx.controller) : ctx.controller;
  s.pending = { player, source: ctx.source, prompt: t.prompt, options, min, max, cancellable: cancellable && player === ctx.controller, into };
  holder[key] = { var: into };
}

const effectSteps = (effects: Effect[], source?: string, controller?: PlayerId): ResolveStep[] =>
  effects.map((effect) => ({ kind: 'effect' as const, effect: cloneJson(effect), ...(source ? { source } : {}), ...(controller !== undefined ? { controller } : {}) }));

/** An ability's costs and effects as plain steps, for running it inside another ability (events, borrowed abilities). */
function asEffects(ability: AbilityDef): Effect[] {
  const out: Effect[] = [];
  for (const c of ability.costs) {
    if (c.type === 'tire' || c.type === 'destroy' || c.type === 'discard' || c.type === 'moveToPantheon' || c.type === 'drain')
      out.push({ type: c.type, target: c.target } as Effect);
    else if (c.type === 'removePower') out.push({ type: 'removePower', target: c.target, amount: c.amount });
    else if (c.type === 'reserve') out.push({ type: 'loseReserve', player: 'you', amount: c.amount });
  }
  return [...out, ...ability.effects];
}

/**
 * Whether a revealed event is discarded without resolving (The Mummy's Curse for festivals,
 * Sydney Opera House for the next event, Yoni). Uses up a one-time cancel.
 */
export function eventCancelled(s: GameState, id: string): boolean {
  if (isSilenced(s, id)) return true;
  if (hasTrait(s, id, 'FESTIVAL') && rulesOf(s, 'festivalsCancelled').length > 0) return true;
  const once = s.rules.findIndex((r) => r.rule.kind === 'nextEventCancelled');
  if (once >= 0) {
    s.rules.splice(once, 1);
    return true;
  }
  return false;
}

/** Puts a card from an oracle, hand or play into its owner's discard (no destroy effects). */
function toDiscard(s: GameState, id: string) {
  const loc = locate(s, id);
  if (loc.zone === 'oracle') {
    const o = s.players[loc.owner].oracles[loc.oracle];
    o.cards.splice(o.cards.indexOf(id), 1);
    if (loc.top) o.revealed = false;
  } else if (loc.zone === 'hand' || loc.zone === 'godsDiscard' || loc.zone === 'designDiscard') {
    const pl = s.players[loc.owner];
    pl[loc.zone] = pl[loc.zone].filter((x) => x !== id);
  } else if (loc.zone !== 'none') return;
  destroyLoose(s, id);
}

/** Takes a card out of whatever discard it is in (to put it somewhere else). */
function fromDiscard(s: GameState, id: string): boolean {
  const loc = locate(s, id);
  if (loc.zone !== 'godsDiscard' && loc.zone !== 'designDiscard') return false;
  const pl = s.players[loc.owner];
  pl[loc.zone] = pl[loc.zone].filter((x) => x !== id);
  Object.assign(s.cards[id], { power: 0, tired: false, attachments: [] });
  return true;
}

/** The oracle (player and index) whose top card is this card. */
function oracleOf(s: GameState, id: string): { player: PlayerId; index: number } | null {
  const loc = locate(s, id);
  return loc.zone === 'oracle' ? { player: loc.owner, index: loc.oracle } : null;
}

/** Continues the ability until it finishes or needs a choice. */
export function advance(s: GameState): 'done' | 'waiting' {
  const r = s.resolving!;
  const base = ctxOf(s);
  const ctx = base;

  if (r.choosingCosts) {
    for (const step of r.steps) {
      if (step.kind !== 'cost') continue;
      const cost = step.cost;
      if (cost.type === 'split') {
        const picks = (cost.picks ??= []);
        if (picks.length >= cost.amount) continue;
        const promised = promisedPower(s, ctx, r.steps.indexOf(step));
        s.pending = {
          player: r.controller,
          source: r.source,
          prompt: `Choose a fighter to pay 1 POWER (${picks.length + 1} of ${cost.amount})`,
          options: splitOptions(s, ctx, picks).filter((id) => s.cards[id].power - picks.filter((x) => x === id).length - (promised[id] ?? 0) > 0),
          min: 1,
          max: 1,
          cancellable: true,
          into: SPLIT,
        };
        return 'waiting';
      }
      const filter = costChoiceFilter(s, ctx, cost);
      if (filter && 'target' in cost) {
        let options = choosable(s, ctx, filter);
        // POWER already promised to an earlier cost can't pay this one too.
        if (cost.type === 'removePower') {
          const need = amountOf(s, ctx, cost.amount);
          const promised = promisedPower(s, ctx, r.steps.indexOf(step));
          options = options.filter((id) => s.cards[id].power - (promised[id] ?? 0) >= need);
        }
        ask(s, ctx, cost, 'target', options, true);
        return 'waiting';
      }
    }
    for (const step of r.steps) if (step.kind === 'cost') pay(s, ctx, step.cost);
    r.steps = r.steps.filter((st) => st.kind !== 'cost');
    r.choosingCosts = false;
  }

  steps: while (r.steps.length > 0) {
    const step = r.steps[0];
    if (step.kind !== 'effect') throw new Error('Cost step after costs were paid');
    const effect = step.effect;
    const ctx = stepCtx(base, step);
    const player = ctx.controller;
    const source = ctx.source;

    switch (effect.type) {
      case 'distribute': {
        if (effect.left === undefined) {
          effect.left = amountOf(s, ctx, effect.amount);
          if (effect.remove) ctx.nums[REMOVED] = 0;
        }
        const t = effect.target;
        const options = ('choose' in t ? candidates(s, ctx, t.choose) : (fixedTargets(s, ctx, t) ?? [])).filter(
          (id) => !effect.remove || s.cards[id].power > 0,
        );
        if (effect.left <= 0 || options.length === 0) {
          r.steps.shift();
          continue steps;
        }
        if (options.length === 1 && !effect.remove) {
          s.cards[options[0]].power += effect.left;
          r.steps.shift();
          continue steps;
        }
        const prompt = 'choose' in t ? t.prompt : effect.remove ? 'Remove 1 POWER' : 'Give 1 POWER';
        s.pending = { player, source, prompt: `${prompt} (${effect.left} left)`, options, min: 1, max: 1, cancellable: false, into: DISTRIBUTE };
        return 'waiting';
      }
      case 'choice':
        s.pending = {
          player: effect.by === 'opponent' ? otherPlayer(player) : player,
          source,
          prompt: effect.prompt,
          labels: effect.labels,
          cancellable: false,
          into: CHOICE,
        };
        return 'waiting';
      case 'chooseNumber': {
        const max = amountOf(s, ctx, effect.max);
        if (max <= effect.min) {
          r.nums[effect.into] = Math.max(0, max);
          r.steps.shift();
          continue steps;
        }
        const labels = Array.from({ length: max - effect.min + 1 }, (_, i) => String(effect.min + i));
        s.pending = { player, source, prompt: effect.prompt, labels, cancellable: false, into: NUMBER };
        return 'waiting';
      }
      case 'if': {
        r.steps.shift();
        const branch = testCondition(s, ctx, effect.test) ? effect.then : (effect.else ?? []);
        r.steps.unshift(...effectSteps(branch));
        continue steps;
      }
      case 'redistribute': {
        // The Seven Scorpions: take all POWER off your characters, then give it back one at a time.
        const ids = candidates(s, ctx, effect.filter);
        const total = ids.reduce((sum, id) => sum + s.cards[id].power, 0);
        for (const id of ids) s.cards[id].power = 0;
        r.steps.shift();
        r.steps.unshift(...effectSteps([{ type: 'distribute', amount: total, target: { choose: effect.filter, prompt: 'Give back 1 POWER' } }], step.source, step.controller));
        continue steps;
      }
      case 'silenceName': {
        const names = [...new Set(Object.values(s.defs).filter((d) => !d.token).map((d) => d.name))].sort();
        s.pending = { player, source, prompt: 'Name a card', labels: names, cancellable: false, into: NAME };
        return 'waiting';
      }
      case 'lookAtHand':
        s.pending = { player, source, prompt: "Your opponent's hand", labels: ['Done'], reveal: [...s.players[otherPlayer(player)].hand], cancellable: false, into: LOOK };
        return 'waiting';
      case 'searchOracle': {
        // Akhet: the event's own oracle.
        const at = oracleOf(s, source);
        const options = at ? s.players[at.player].oracles[at.index].cards.filter((id) => id !== source && matches(s, ctx, id, { ...effect.filter, zones: undefined, who: 'any' }, true)) : [];
        if (options.length === 0) {
          r.steps.shift();
          continue steps;
        }
        s.pending = { player, source, prompt: 'Choose a card to put on top', options, reveal: options, min: 1, max: 1, cancellable: false, into: AKHET };
        return 'waiting';
      }
      case 'peekDesignTop': {
        const deck = s.players[player].designDeck;
        if (deck.length === 0) {
          r.steps.shift();
          continue steps;
        }
        s.pending = {
          player,
          source,
          prompt: 'Top card of your design deck',
          labels: ['Keep it on top', 'Put it at the bottom'],
          reveal: [deck[0]],
          cancellable: false,
          into: 'peekDesignTop',
        };
        return 'waiting';
      }
    }

    for (const [key, t] of targetsOf(effect)) {
      if (!('choose' in t) || (t.as && ctx.vars[t.as])) continue;
      const options = choosable(s, ctx, t.choose);
      if (options.length === 0) {
        r.steps.shift(); // nothing to target: this part does nothing
        continue steps;
      }
      ask(s, ctx, effect, key, options, false);
      return 'waiting';
    }
    // Questions that come after the targets are known.
    const q = afterTargetsQuestion(s, ctx, effect);
    if (q === 'skip') {
      r.steps.shift();
      continue steps;
    }
    if (q === 'waiting') return 'waiting';
    r.steps.shift();
    if (effect.type === 'revealOracle') {
      revealOracle(s, ctx, effect.target, step);
      continue steps;
    }
    apply(s, ctx, effect);
  }

  void ctx;
  // A played design card goes to the design discard once it has resolved.
  const pl = s.players[r.controller];
  if (pl.hand.includes(r.source)) {
    pl.hand = pl.hand.filter((id) => id !== r.source);
    pl.designDiscard.push(r.source);
  }
  s.resolving = null;
  return 'done';
}

/**
 * Effects that ask something once their targets are known (which trait, what to do with a
 * peeked card, the order of an oracle, which ability, which army). 'go' = apply it now.
 */
function afterTargetsQuestion(s: GameState, ctx: Ctx, e: Effect): 'go' | 'skip' | 'waiting' {
  const ids = (t: Target) => (fixedTargets(s, ctx, t) ?? []).filter((id) => s.cards[id]);
  const base = { player: ctx.controller, source: ctx.source, cancellable: false };
  switch (e.type) {
    case 'copyTrait': {
      const from = ids(e.from)[0];
      const to = ids(e.target)[0];
      if (!from || !to) return 'skip';
      const traits = traitsOf(s, from).filter((tr) => !hasTrait(s, to, tr));
      if (traits.length === 0) return 'skip';
      s.pending = { ...base, prompt: `Which trait of ${defOf(s, from).name}?`, labels: traits, into: TRAIT };
      return 'waiting';
    }
    case 'peekOracle': {
      const top = ids(e.target)[0];
      if (!top) return 'skip';
      const isEvent = defOf(s, top).kind === 'event';
      if (isEvent && e.discardEvent === 'must') {
        s.log.push(`${defOf(s, top).name} is discarded`);
        toDiscard(s, top);
        return 'skip';
      }
      const labels = ['Leave it'];
      if (isEvent && e.discardEvent === 'may') labels.push('Discard it');
      if (isEvent && e.resolveEventAsYours) labels.push('Resolve it as yours');
      if (e.mayBottom) labels.push('Put it at the bottom');
      s.pending = { ...base, prompt: 'Top card of the oracle', labels, reveal: [top], into: PEEK };
      return 'waiting';
    }
    case 'reorderOracle': {
      const top = ids(e.target)[0];
      const at = top ? oracleOf(s, top) : null;
      if (!at) return 'skip';
      const cards = s.players[at.player].oracles[at.index].cards;
      const order = (e.order ??= []);
      const left = cards.filter((id) => !order.includes(id));
      if (left.length <= 1) {
        s.players[at.player].oracles[at.index].cards = [...order, ...left];
        return 'skip';
      }
      s.pending = { ...base, prompt: `Card ${order.length + 1} from the top`, options: left, reveal: left, min: 1, max: 1, into: REORDER };
      return 'waiting';
    }
    case 'copyAbility':
    case 'borrowAbility': {
      const from = ids(e.from)[0];
      if (!from) return 'skip';
      const usable = abilityIndexes(s, from).filter((i) => i < GAINED && borrowable(s, ctx, from, i, e.type === 'borrowAbility'));
      if (usable.length === 0) return 'skip';
      if (usable.length === 1) {
        takeAbility(s, ctx, e, from, usable[0]);
        return 'skip';
      }
      const texts = defOf(s, from).abilities ?? [];
      s.pending = { ...base, prompt: 'Which ability?', labels: usable.map((i) => texts[i]?.text ?? `Ability ${i + 1}`), into: `${PICK_ABILITY}:${usable.join(',')}` };
      return 'waiting';
    }
    case 'moveToBattlefieldOwnerPicksArmy': {
      const id = ids(e.target)[0];
      if (!id) return 'skip';
      const owner = s.cards[id].owner;
      s.pending = { ...base, player: owner, prompt: `Which army does ${defOf(s, id).name} fight for?`, labels: ['Its owner (you)', 'The other player'], into: ARMY };
      return 'waiting';
    }
  }
  return 'go';
}

/** Whether an ability of another card can be copied or borrowed now (its costs payable when borrowed). */
function borrowable(s: GameState, ctx: Ctx, from: string, index: number, borrow: boolean): boolean {
  const ability = abilityAt(s, from, index);
  if (!ability || ability.timing === 'reveal') return false;
  if (!borrow) return true;
  const theirs: Ctx = { ...ctx, source: from };
  return ability.costs.every((c) => c.type !== 'split' && c.type !== 'select' && canPay(s, theirs, c));
}

/** Copy: the receiving card gains the ability this turn. Borrow: run it now with the other card as its source. */
function takeAbility(s: GameState, ctx: Ctx, e: Extract<Effect, { type: 'copyAbility' | 'borrowAbility' }>, from: string, index: number) {
  if (e.type === 'copyAbility') {
    for (const to of fixedTargets(s, ctx, e.to) ?? []) {
      s.gained.push({ card: to, from, index });
      s.log.push(`${defOf(s, to).name} copies an ability of ${defOf(s, from).name}`);
    }
    return;
  }
  const ability = abilityAt(s, from, index)!;
  s.log.push(`P${ctx.controller} uses ${defOf(s, from).name}'s ability`);
  const r = s.resolving!;
  r.steps.splice(1, 0, ...effectSteps(asEffects(ability), from, ctx.controller));
}

/** Kremlin, Mist of the Smoking Mirror: turn a top card face-up; an event resolves for its holder. */
function revealOracle(s: GameState, ctx: Ctx, target: Target, step: ResolveStep) {
  void step;
  for (const top of fixedTargets(s, ctx, target) ?? []) {
    const at = oracleOf(s, top);
    if (!at) continue;
    const oracle = s.players[at.player].oracles[at.index];
    if (oracle.revealed) continue;
    oracle.revealed = true;
    const d = defOf(s, top);
    s.log.push(`${d.name} is revealed`);
    if (d.kind !== 'event') continue;
    if (eventCancelled(s, top)) {
      s.log.push(`${d.name} is discarded without effect`);
      toDiscard(s, top);
      continue;
    }
    const ability = abilityAt(s, top, 0);
    const effects: Effect[] = [...(ability ? asEffects(ability) : []), { type: 'discardCard', target: { ref: 'self' } }];
    s.resolving!.steps.splice(0, 0, ...effectSteps(effects, top, at.player));
  }
}

/** POWER that cost steps before this one will take from each card. */
function promisedPower(s: GameState, ctx: Ctx, before: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const st of s.resolving!.steps.slice(0, before)) {
    if (st.kind !== 'cost') continue;
    const c = st.cost;
    if (c.type === 'removePower')
      for (const id of fixedTargets(s, ctx, c.target) ?? []) out[id] = (out[id] ?? 0) + amountOf(s, ctx, c.amount);
    if (c.type === 'split') for (const id of c.picks ?? []) out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}

/** Records the chosen cards and continues. */
export function answerChoice(s: GameState, cards: string[]): 'done' | 'waiting' {
  const p = s.pending!;
  const r = s.resolving!;
  if (p.into === SPLIT) {
    const step = r.steps.find((st) => st.kind === 'cost' && st.cost.type === 'split' && (st.cost.picks?.length ?? 0) < st.cost.amount);
    if (step && step.kind === 'cost' && step.cost.type === 'split') step.cost.picks!.push(...cards);
  } else if (p.into === AKHET) {
    // Akhet: the chosen card goes on top, the rest is shuffled; the event itself is discarded.
    const at = oracleOf(s, cards[0]);
    if (at) {
      const oracle = s.players[at.player].oracles[at.index];
      const ev = r.source;
      const rest = oracle.cards.filter((id) => id !== cards[0] && id !== ev);
      const shuffled = shuffle(rest, s.rng);
      s.rng = shuffled.state;
      if (oracle.cards.includes(ev)) {
        oracle.cards = oracle.cards.filter((id) => id !== ev);
        destroyLoose(s, ev);
      }
      oracle.cards = [cards[0], ...shuffled.items];
      oracle.revealed = true;
    }
    r.steps.shift();
  } else if (p.into === REORDER) {
    const step = r.steps[0];
    if (step.kind === 'effect' && step.effect.type === 'reorderOracle') (step.effect.order ??= []).push(cards[0]);
  } else if (p.into === DISTRIBUTE) {
    const step = r.steps[0];
    if (step.kind === 'effect' && step.effect.type === 'distribute') {
      for (const id of cards) {
        if (step.effect.remove) {
          s.cards[id].power -= 1;
          r.nums[REMOVED] = (r.nums[REMOVED] ?? 0) + 1;
        } else s.cards[id].power += 1;
      }
      step.effect.left = (step.effect.left ?? 0) - 1;
    }
  } else {
    r.vars[p.into] = cards;
  }
  s.pending = null;
  return advance(s);
}

/** Records a labeled choice and continues. */
export function answerOption(s: GameState, option: number): 'done' | 'waiting' {
  const p = s.pending!;
  const r = s.resolving!;
  s.pending = null;
  const step = r.steps[0];
  const effect = step?.kind === 'effect' ? step.effect : null;
  if (p.into === 'peekDesignTop') {
    r.steps.shift();
    if (option === 1) {
      const deck = s.players[r.controller].designDeck;
      deck.push(deck.shift()!);
    }
  } else if (p.into === CHOICE && effect?.type === 'choice') {
    r.steps.shift();
    s.log.push(`${p.player === r.controller ? 'Chosen' : 'The opponent chooses'}: ${effect.labels[option]}`);
    r.steps.unshift(...effectSteps(effect.branches[option] ?? []));
  } else if (p.into === NUMBER && effect?.type === 'chooseNumber') {
    r.steps.shift();
    (r.nums ??= {})[effect.into] = effect.min + option;
  } else if (effect) {
    const ctx = stepCtx(ctxOf(s), step);
    const label = p.labels?.[option] ?? '';
    r.steps.shift();
    if (p.into === TRAIT && effect.type === 'copyTrait') {
      for (const id of fixedTargets(s, ctx, effect.target) ?? []) s.modifiers.push({ card: id, addTraits: [label], permanent: true });
      s.log.push(`Gains the trait ${label}`);
    } else if (p.into === NAME) {
      s.silenced.push({ name: label, permanent: false });
      s.log.push(`Cards named ${label} are cancelled this turn`);
    } else if (p.into === PEEK && effect.type === 'peekOracle') {
      const top = (fixedTargets(s, ctx, effect.target) ?? [])[0];
      const at = top ? oracleOf(s, top) : null;
      if (top && at) {
        if (label === 'Discard it') {
          s.log.push(`${defOf(s, top).name} is discarded`);
          toDiscard(s, top);
        } else if (label === 'Put it at the bottom') {
          const o = s.players[at.player].oracles[at.index];
          o.cards = [...o.cards.filter((x) => x !== top), top];
          o.revealed = false;
        } else if (label === 'Resolve it as yours') {
          const ability = abilityAt(s, top, 0);
          const effects: Effect[] = [...(ability ? asEffects(ability) : []), { type: 'discardCard', target: { ref: 'self' } }];
          s.log.push(`${defOf(s, top).name} resolves for P${ctx.controller}`);
          r.steps.unshift(...effectSteps(effects, top, ctx.controller));
        }
      }
    } else if (p.into.startsWith(PICK_ABILITY) && (effect.type === 'copyAbility' || effect.type === 'borrowAbility')) {
      const from = (fixedTargets(s, ctx, effect.from) ?? [])[0];
      const index = Number(p.into.split(':')[1].split(',')[option]);
      r.steps.unshift(step); // takeAbility inserts after the current step
      takeAbility(s, ctx, effect, from, index);
      r.steps.shift();
    } else if (p.into === ARMY && effect.type === 'moveToBattlefieldOwnerPicksArmy') {
      const id = (fixedTargets(s, ctx, effect.target) ?? [])[0];
      if (id) moveToArmy(s, id, option === 0 ? s.cards[id].owner : otherPlayer(s.cards[id].owner));
    }
  }
  return advance(s);
}

/** Cancels an ability (or a card being played) while its cost targets are being chosen (nothing was paid). */
export function cancelAbility(s: GameState) {
  const r = s.resolving!;
  const key = usageKey(r.source, r.ability);
  s.moveCount = Math.max(0, (s.moveCount ?? 0) - 1); // a cancelled move isn't a move
  if (s.used[key]) s.used[key] = Math.max(0, s.used[key] - 1);
  if (s.used[key] === 0) delete s.used[key];
  s.log.pop();
  s.resolving = null;
  s.pending = null;
}

// ---------------------------------------------------------------------------
// Costs and effects
// ---------------------------------------------------------------------------

function findInDesignDeck(state: GameState, player: PlayerId, name: string): string | undefined {
  return state.players[player].designDeck.find((id) => defOf(state, id).name.toUpperCase() === name.toUpperCase());
}

function pay(s: GameState, ctx: Ctx, cost: Cost) {
  switch (cost.type) {
    case 'select':
      return;
    case 'reserve':
      s.players[ctx.controller].reserve -= cost.amount;
      return;
    case 'split':
      for (const id of cost.picks ?? []) s.cards[id].power -= 1;
      return;
  }
  const ids = fixedTargets(s, ctx, cost.target) ?? [];
  switch (cost.type) {
    case 'tire':
      for (const id of ids) s.cards[id].tired = true;
      return;
    case 'destroy':
      for (const id of ids) destroy(s, id);
      return;
    case 'discard':
      for (const id of ids) discardFromHand(s, id);
      return;
    case 'moveToPantheon':
      apply(s, ctx, { type: 'moveToPantheon', target: { var: '_' } }, ids);
      return;
    case 'drain':
      ctx.nums[REMOVED] = 0;
      for (const id of ids) {
        ctx.nums[REMOVED] += s.cards[id].power;
        s.cards[id].power = 0;
      }
      return;
    case 'removePower': {
      const n = amountOf(s, ctx, cost.amount);
      for (const id of ids) s.cards[id].power -= n;
      ctx.nums[REMOVED] = n * ids.length;
      return;
    }
  }
}

function discardFromHand(s: GameState, id: string) {
  const loc = locate(s, id);
  if (loc.zone !== 'hand') return;
  const pl = s.players[loc.owner];
  pl.hand = pl.hand.filter((x) => x !== id);
  pl.designDiscard.push(id);
  s.log.push(`P${loc.owner} discards ${defOf(s, id).name}`);
}

/** Removes POWER from a card, unless it is protected from this player (Belenus). Returns what was removed. */
function takePower(s: GameState, ctx: Ctx, id: string, amount: number): number {
  if (hasStatic(s, id, 'protected') && s.cards[id].owner !== ctx.controller) return 0;
  const n = Math.min(s.cards[id].power, Math.max(0, amount));
  s.cards[id].power -= n;
  return n;
}

/** Each player of a reference, with the context seen from their side (for counting). */
const sides = (ctx: Ctx, ref: PlayerRef) => playersOf(ctx, ref).map((p) => ({ p, side: { ...ctx, controller: p } }));

function apply(s: GameState, ctx: Ctx, e: Effect, given?: string[]) {
  const first = targetsOf(e)[0]?.[1];
  const ids = () => given ?? (first ? (fixedTargets(s, ctx, first) ?? []) : []).filter((id) => s.cards[id]);
  const amount = (a: Amount) => amountOf(s, ctx, a);
  switch (e.type) {
    case 'gainReserve':
      for (const { p, side } of sides(ctx, e.player)) gainReserve(s, p, amountOf(s, side, e.amount));
      break;
    case 'loseReserve':
      for (const { p, side } of sides(ctx, e.player)) {
        // Flooding of the Nile: nobody removes POWER from that reserve during influence.
        if (s.phase === 'influence' && rulesOf(s, 'reserveProtected').some((r) => r.owner === p)) continue;
        const pl = s.players[p];
        pl.reserve = Math.max(0, pl.reserve - amountOf(s, side, e.amount));
      }
      break;
    case 'addPower': {
      const n = capGain(s, amount(e.amount));
      for (const id of ids()) s.cards[id].power += n;
      break;
    }
    case 'removePower': {
      // An effect removes whatever is there (a cost must be paid in full).
      const n = amount(e.amount);
      ctx.nums[REMOVED] = ids().reduce((sum, id) => sum + takePower(s, ctx, id, n), 0);
      break;
    }
    case 'drain':
      ctx.nums[REMOVED] = ids().reduce((sum, id) => sum + takePower(s, ctx, id, s.cards[id].power), 0);
      break;
    case 'discard':
      for (const id of ids()) discardFromHand(s, id);
      break;
    case 'ready':
      for (const id of ids()) {
        s.cards[id].tired = false;
        if (e.resetUses) resetUses(s, id);
      }
      break;
    case 'resetUses':
      for (const id of ids()) resetUses(s, id);
      break;
    case 'tire':
      for (const id of ids()) s.cards[id].tired = true;
      break;
    case 'draw':
      for (const { p, side } of sides(ctx, e.player ?? 'you')) {
        const pl = s.players[p];
        pl.hand.push(...pl.designDeck.splice(0, amountOf(s, side, e.amount)));
      }
      break;
    case 'modify':
      for (const id of ids()) {
        let attack = e.attack === undefined ? undefined : amount(e.attack);
        let maxPower = e.maxPower === undefined ? undefined : amount(e.maxPower);
        if (e.minZero && attack !== undefined) attack = Math.max(attack, -attackOf(s, id));
        if (e.minZero && maxPower !== undefined) maxPower = Math.max(maxPower, -maxPowerOf(s, id));
        s.modifiers.push({ card: id, attack, maxPower, addTraits: e.addTraits, onlyTraits: e.clearTraitsExcept, permanent: e.permanent });
      }
      break;
    case 'createEquipment': {
      const defId = `token:${e.token.key}`;
      if (!s.defs[defId]) {
        s.defs[defId] = {
          id: defId,
          kind: 'equipment',
          name: e.token.name,
          era: 0,
          mythology: defOf(s, ctx.source).mythology,
          traits: e.token.slot === 'weapon' ? ['WEAPON'] : e.token.slot === 'armor' ? ['ARMOR'] : [],
          slot: e.token.slot,
          cost: 0,
          attack: e.token.attack,
          maxPower: e.token.maxPower,
          token: true,
        };
      }
      const target = ids()[0];
      if (!target) break;
      if (e.token.slot === 'weapon' && hasStatic(s, target, 'noWeapons')) break;
      const id = `tk${s.nextId++}`;
      s.cards[id] = { id, defId, owner: ctx.controller, power: 0, tired: false, attachments: [] };
      s.cards[target].attachments.push(id);
      break;
    }
    case 'peekDesignTop':
      break; // handled as a choice in advance()
    case 'searchEquip': {
      const pl = s.players[ctx.controller];
      const found = findInDesignDeck(s, ctx.controller, e.name);
      const target = ids()[0];
      if (found && target && !equipProblem(s, found, target)) {
        s.cards[target].power -= costOf(s, found, target);
        pl.designDeck = pl.designDeck.filter((id) => id !== found);
        s.cards[target].attachments.push(found);
        s.log.push(`${defOf(s, target).name} equips ${defOf(s, found).name}`);
      }
      const shuffled = shuffle(pl.designDeck, s.rng);
      pl.designDeck = shuffled.items;
      s.rng = shuffled.state;
      break;
    }
    case 'moveToPantheon':
      for (const id of ids()) {
        const loc = locate(s, id);
        if (loc.zone !== 'oracle' && loc.zone !== 'battlefield' && loc.zone !== 'godsDiscard') continue;
        if (loc.zone === 'battlefield' && hasStatic(s, id, 'immovableFromBattlefield')) continue;
        if (e.payCost === 'reserve') {
          // "…removing as much POWER as its cost", from your reserve.
          const d = defOf(s, id);
          const cost = 'cost' in d ? d.cost : 0;
          const pl = s.players[ctx.controller];
          if (pl.reserve < cost) continue;
          pl.reserve -= cost;
        }
        if (loc.zone === 'oracle') {
          const oracle = s.players[loc.owner].oracles[loc.oracle];
          oracle.cards.splice(oracle.cards.indexOf(id), 1);
          if (loc.top) oracle.revealed = false;
          if (defOf(s, id).kind === 'resource') s.cards[id].power = 0;
        }
        if (loc.zone === 'battlefield') s.players[loc.owner].battlefield = s.players[loc.owner].battlefield.filter((x) => x !== id);
        if (loc.zone === 'godsDiscard') fromDiscard(s, id);
        // Back from the discard: to the pantheon of the player using the ability.
        s.players[loc.zone === 'godsDiscard' ? ctx.controller : loc.owner].pantheon.push(id);
        s.log.push(`${defOf(s, id).name} moves to the pantheon`);
      }
      break;
    case 'moveToBattlefield':
      for (const id of ids()) {
        const loc = locate(s, id);
        if (loc.zone === 'pantheon') {
          s.players[loc.owner].pantheon = s.players[loc.owner].pantheon.filter((x) => x !== id);
        } else if (loc.zone === 'godsDiscard') {
          s.players[loc.owner].godsDiscard = s.players[loc.owner].godsDiscard.filter((x) => x !== id);
          Object.assign(s.cards[id], { power: 0, tired: false, attachments: [] });
        } else continue;
        s.players[loc.owner].battlefield.push(id);
        if (!s.fought.includes(id)) s.fought.push(id);
        if (e.fightsAsReady) s.readyFighters.push(id);
        s.log.push(`${defOf(s, id).name} moves to the battlefield`);
      }
      break;
    case 'createCharacter': {
      const defId = `token:${e.token.key}`;
      if (!s.defs[defId]) {
        s.defs[defId] = {
          id: defId,
          kind: 'character',
          name: e.token.name,
          era: 0,
          mythology: defOf(s, ctx.source).mythology,
          traits: e.token.traits ?? [],
          cost: 0,
          attack: e.token.attack,
          maxPower: e.token.maxPower,
          token: true,
        };
      }
      const count = e.count === undefined ? 1 : amount(e.count);
      for (let i = 0; i < count; i++) {
        const id = `tk${s.nextId++}`;
        s.cards[id] = { id, defId, owner: ctx.controller, power: e.token.power, tired: false, attachments: [] };
        s.players[ctx.controller].pantheon.push(id);
        if (e.destroyAtEndOfTurn) s.endOfTurnDestroy.push(id);
        if (e.destroyAfterBattle) s.afterBattleDestroy.push(id);
        s.log.push(`${e.token.name} is created`);
      }
      break;
    }
    case 'destroy':
      for (const id of ids()) destroy(s, id);
      break;
    case 'playerMove': {
      const p = ctx.controller;
      const c = s.cards[e.card];
      if (e.move === 'meditate') {
        c.tired = true;
        c.power += CONFIG.meditatePower + rulesOf(s, 'meditateBonus').reduce((sum, r) => sum + r.rule.amount, 0);
        s.log.push(`P${p} meditates with ${defOf(s, c.id).name}`);
      } else if (e.move === 'equip' && e.target) {
        const target = s.cards[e.target];
        target.power -= costOf(s, e.card, target.id);
        s.players[p].hand = s.players[p].hand.filter((id) => id !== e.card);
        target.attachments.push(e.card);
        s.rules = s.rules.filter((r) => !(r.rule.kind === 'nextEquipDiscount' && r.owner === p)); // Olaus Wormius: used up
        s.log.push(`P${p} equips ${defOf(s, e.card).name} on ${defOf(s, target.id).name}`);
      } else if (e.move === 'assign') s.assigned.push(e.card);
      break;
    }
    case 'discardCard':
      for (const id of ids()) if (locate(s, id).zone === 'oracle') toDiscard(s, id);
      break;
    case 'trimPower':
      for (const id of ids()) s.cards[id].power = Math.min(s.cards[id].power, maxPowerOf(s, id));
      break;
    case 'movePower': {
      let n = amount(e.amount);
      if (e.from === 'yourReserve' || e.from === 'opponentReserve') {
        const pl = s.players[e.from === 'yourReserve' ? ctx.controller : otherPlayer(ctx.controller)];
        n = Math.min(n, pl.reserve);
        pl.reserve -= n;
      } else {
        const from = (fixedTargets(s, ctx, e.from) ?? [])[0];
        n = from ? takePower(s, ctx, from, n) : 0;
      }
      if (e.to === 'yourReserve') s.players[ctx.controller].reserve += n;
      else for (const id of (fixedTargets(s, ctx, e.to) ?? []).slice(0, 1)) s.cards[id].power += n;
      break;
    }
    case 'rehand': {
      const pl = s.players[ctx.controller];
      const n = pl.hand.length;
      pl.designDiscard.push(...pl.hand);
      pl.hand = [];
      pl.hand.push(...pl.designDeck.splice(0, Math.max(0, n - e.less)));
      s.log.push(`P${ctx.controller} discards ${n} cards and draws ${pl.hand.length}`);
      break;
    }
    case 'clearAttackChanges':
      for (const id of ids())
        for (const m of s.modifiers) {
          if (m.card !== id || !m.attack) continue;
          if (e.which === 'all' || (e.which === 'bonuses' ? m.attack > 0 : m.attack < 0)) delete m.attack;
        }
      break;
    case 'copyTrait':
      break; // asked in afterTargetsQuestion
    case 'takeDesignTopIf': {
      const pl = s.players[ctx.controller];
      const top = pl.designDeck[0];
      if (!top) break;
      const d = defOf(s, top);
      const f = e.filter;
      const ok =
        (f.kinds ?? ALL_KINDS).includes(d.kind) &&
        (!f.slot || (d.kind === 'equipment' && (d.summon ? 'summon' : d.slot) === f.slot)) &&
        (!f.traits || f.traits.some((tr) => d.traits.includes(tr)));
      if (ok) {
        pl.hand.push(pl.designDeck.shift()!);
        s.log.push(`P${ctx.controller} reveals ${d.name} and takes it`);
      }
      break;
    }
    case 'returnToHand':
      for (const id of ids()) {
        const loc = locate(s, id);
        if (loc.zone === 'attached') s.cards[loc.carrier].attachments = s.cards[loc.carrier].attachments.filter((x) => x !== id);
        else if (!fromDiscard(s, id)) continue;
        Object.assign(s.cards[id], { power: 0, tired: false });
        s.players[s.cards[id].owner].hand.push(id);
        s.log.push(`${defOf(s, id).name} returns to its owner's hand`);
      }
      break;
    case 'moveEquipment': {
      const eq = (fixedTargets(s, ctx, e.equipment) ?? [])[0];
      const to = (fixedTargets(s, ctx, e.to) ?? [])[0];
      const loc = eq ? locate(s, eq) : null;
      if (!eq || !to || loc?.zone !== 'attached' || loc.carrier === to || equipProblem(s, eq, to, true)) break;
      s.cards[loc.carrier].attachments = s.cards[loc.carrier].attachments.filter((x) => x !== eq);
      s.cards[to].attachments.push(eq);
      s.log.push(`${defOf(s, eq).name} moves to ${defOf(s, to).name}`);
      break;
    }
    case 'untargetable':
      s.untargetable.push(...ids());
      break;
    case 'silence':
      for (const id of ids()) {
        s.silenced.push({ card: id, permanent: e.duration === 'permanent' });
        s.log.push(`${defOf(s, id).name}'s abilities are ${e.duration === 'permanent' ? 'removed' : 'cancelled'}`);
      }
      break;
    case 'rule': {
      const rule = cloneJson(e.rule);
      if (e.target && rule.kind === 'freeAssign') rule.card = (fixedTargets(s, ctx, e.target) ?? [])[0];
      s.rules.push({ rule, owner: ctx.controller, turn: s.turn, until: e.duration });
      break;
    }
    case 'swapTiming':
      s.timingSwaps.push(...ids());
      break;
    case 'newOracle': {
      const cards = ids().filter((id) => fromDiscard(s, id));
      const groups = e.each ? cards.map((id) => [id]) : cards.length ? [cards] : [];
      for (const g of groups) {
        const shuffled = shuffle(g, s.rng);
        s.rng = shuffled.state;
        s.players[ctx.controller].oracles.push({ cards: shuffled.items, revealed: false });
      }
      if (groups.length) s.log.push(`P${ctx.controller} creates ${groups.length === 1 ? 'a new oracle' : `${groups.length} new oracles`}`);
      break;
    }
    case 'splitOracle':
      for (const id of ids()) {
        const at = oracleOf(s, id);
        if (!at) continue;
        const pl = s.players[at.player];
        const o = pl.oracles[at.index];
        if (o.cards.length < 2) continue;
        const half = Math.ceil(o.cards.length / 2);
        pl.oracles.push({ cards: o.cards.splice(half), revealed: false });
        s.log.push(`An oracle is split in two`);
      }
      break;
    case 'discardOracle':
      for (const id of ids()) {
        const at = oracleOf(s, id);
        if (!at) continue;
        const o = s.players[at.player].oracles[at.index];
        for (const c of [...o.cards]) toDiscard(s, c);
        s.log.push(`An oracle is discarded`);
      }
      break;
    case 'discardOracleTop':
      for (const id of ids()) {
        s.log.push(`${defOf(s, id).name} is discarded from an oracle`);
        toDiscard(s, id);
      }
      break;
    case 'putUnderOracle': {
      const card = (fixedTargets(s, ctx, e.card) ?? [])[0];
      const top = (fixedTargets(s, ctx, e.oracle) ?? [])[0];
      const at = top ? oracleOf(s, top) : null;
      if (!card || !at || !fromDiscard(s, card)) break;
      s.players[at.player].oracles[at.index].cards.push(card);
      s.log.push(`${defOf(s, card).name} goes under an oracle`);
      break;
    }
    case 'takeControl':
      for (const id of ids()) takeControl(s, ctx, id, e.until);
      break;
    case 'stealEquipment': {
      // Nue: the equipment moves to your character (equip rules apply, its cost is ignored).
      const eq = (fixedTargets(s, ctx, e.equipment) ?? [])[0];
      const to = (fixedTargets(s, ctx, e.to) ?? [])[0];
      const loc = eq ? locate(s, eq) : null;
      if (!eq || !to || loc?.zone !== 'attached' || equipProblem(s, eq, to, true)) break;
      if (uncontrollable(s, loc.carrier, loc.owner)) break;
      s.cards[loc.carrier].attachments = s.cards[loc.carrier].attachments.filter((x) => x !== eq);
      s.cards[to].attachments.push(eq);
      s.log.push(`${defOf(s, to).name} takes ${defOf(s, eq).name}`);
      break;
    }
    case 'copyMaxPower': {
      const from = (fixedTargets(s, ctx, e.from) ?? [])[0];
      if (!from) break;
      for (const id of fixedTargets(s, ctx, e.to) ?? []) s.modifiers.push({ card: id, maxPower: maxPowerOf(s, from) - maxPowerOf(s, id) });
      break;
    }
    case 'peekOracle':
    case 'reorderOracle':
    case 'copyAbility':
    case 'borrowAbility':
    case 'moveToBattlefieldOwnerPicksArmy':
      break; // asked in afterTargetsQuestion
    case 'destroyAfterBattle':
      s.afterBattleDestroy.push(...ids());
      break;
    case 'fillPower':
      for (const id of ids()) s.cards[id].power = Math.max(s.cards[id].power, maxPowerOf(s, id));
      break;
    case 'preventAssign':
      s.cantAssign.push(...ids());
      break;
    case 'becomeActive':
      s.active = ctx.controller;
      s.log.push(`P${ctx.controller} becomes the active player`);
      break;
    case 'battleMode':
      s.battleMode = { mode: e.mode, card: ctx.source };
      break;
  }
}

function resetUses(s: GameState, id: string) {
  for (const k of Object.keys(s.used)) if (k.startsWith(`${id}:`)) delete s.used[k];
}

/**
 * Destroys a card in play. Characters and resources go to the gods discard,
 * equipment to the design discard, with what they carry. Tokens vanish.
 */
export function destroy(s: GameState, id: string) {
  const c = s.cards[id];
  if (!c) return;
  const loc = locate(s, id);
  if (loc.zone === 'none') return;
  const pl = s.players[loc.owner];
  if (loc.zone !== 'attached' && loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return; // not in play
  const neutral: Ctx = { controller: loc.owner, source: '', timing: 'influence', vars: {}, nums: {} };
  const ruleSaves = rulesOf(s, 'indestructible').some((r) => matches(s, neutral, id, { zones: ['pantheon', 'battlefield'], ...r.rule.filter }));
  if (hasStatic(s, id, 'indestructible') || ruleSaves) {
    s.log.push(`${defOf(s, id).name} can't be destroyed`);
    return;
  }
  if (loc.zone === 'attached') s.cards[loc.carrier].attachments = s.cards[loc.carrier].attachments.filter((x) => x !== id);
  else if (loc.zone === 'pantheon' || loc.zone === 'battlefield') {
    pl.pantheon = pl.pantheon.filter((x) => x !== id);
    pl.battlefield = pl.battlefield.filter((x) => x !== id);
  }
  s.log.push(`${defOf(s, id).name} is destroyed`);
  s.assigned = s.assigned.filter((x) => x !== id);
  s.modifiers = s.modifiers.filter((m) => m.card !== id);
  for (const a of [...c.attachments]) destroyLoose(s, a);
  c.attachments = [];
  destroyLoose(s, id);
}

/** Moves a character to a player's battlefield (the army it fights for); another player's army keeps it this turn. */
export function moveToArmy(s: GameState, id: string, army: PlayerId) {
  const loc = locate(s, id);
  if (loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return;
  if (loc.zone === 'battlefield' && loc.owner === army) return;
  const from = s.players[loc.owner];
  from.pantheon = from.pantheon.filter((x) => x !== id);
  from.battlefield = from.battlefield.filter((x) => x !== id);
  s.players[army].battlefield.push(id);
  if (!s.fought.includes(id)) s.fought.push(id);
  const owner = s.cards[id].owner;
  if (army !== owner && !s.borrowed.some((b) => b.card === id))
    s.borrowed.push({ card: id, owner, by: army, until: 'turn', zone: 'pantheon', move: s.moveCount });
  s.log.push(`${defOf(s, id).name} fights for P${army}`);
}

/** Gives a borrowed character back to its owner's pantheon. */
export function returnBorrowed(s: GameState, id: string) {
  const b = s.borrowed.find((x) => x.card === id);
  s.borrowed = s.borrowed.filter((x) => x.card !== id);
  if (!b || !s.cards[id]) return;
  const loc = locate(s, id);
  if (loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return;
  const pl = s.players[loc.owner];
  pl.pantheon = pl.pantheon.filter((x) => x !== id);
  pl.battlefield = pl.battlefield.filter((x) => x !== id);
  s.players[b.owner][b.zone].push(id);
  s.log.push(`${defOf(s, id).name} returns to P${b.owner}`);
}

/** Puk: a character taken "until your next move" comes back once that player makes another move. */
export function returnAfterMove(s: GameState) {
  for (const b of [...s.borrowed]) if (b.until === 'nextMove' && s.moveCount > b.move) returnBorrowed(s, b.card);
}

/** Camelot, Couger: some characters can't be controlled by another player. */
function uncontrollable(s: GameState, id: string, holder: PlayerId): boolean {
  if (rulesOf(s, 'uncontrollable').some((r) => r.owner === holder) && characterDef(s, id)) return true;
  return activeStatics(s).some(
    (st) => st.owner === holder && st.ability.type === 'uncontrollable' && st.ability.traits.some((tr) => hasTrait(s, id, tr)),
  );
}

/** Moves a card in play to another player's side (its owner stays the same). */
function takeControl(s: GameState, ctx: Ctx, id: string, until: 'permanent' | 'nextMove') {
  const loc = locate(s, id);
  if (loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return;
  if (loc.owner === ctx.controller || uncontrollable(s, id, loc.owner)) return;
  const from = s.players[loc.owner];
  from[loc.zone] = from[loc.zone].filter((x) => x !== id);
  s.players[ctx.controller][loc.zone].push(id);
  s.assigned = s.assigned.filter((x) => x !== id);
  if (until === 'nextMove') s.borrowed.push({ card: id, owner: loc.owner, by: ctx.controller, until, zone: loc.zone, move: s.moveCount });
  s.log.push(`P${ctx.controller} takes control of ${defOf(s, id).name}`);
}

/** Puts a card that already left play into its discard (or removes a token). */
function destroyLoose(s: GameState, id: string) {
  const c = s.cards[id];
  const d = defOf(s, id);
  if (d.token) {
    delete s.cards[id];
    return;
  }
  c.tired = false;
  c.power = 0;
  const pl = s.players[c.owner];
  if (d.kind === 'equipment') pl.designDiscard.push(id);
  else pl.godsDiscard.push(id);
}

/** Static changes to a reserve at the end of each reorganization (Atlantis). */
export function reserveEachTurn(s: GameState) {
  for (const p of [0, 1] as PlayerId[]) {
    for (const st of defOf(s, s.players[p].pantheonId).statics ?? []) {
      if (st.type !== 'reserveEachTurn') continue;
      if (st.amount >= 0) gainReserve(s, p, st.amount);
      else s.players[p].reserve = Math.max(0, s.players[p].reserve + st.amount);
    }
  }
}

/** End of turn: temporary cards are destroyed, uses reset and "until end of turn" changes end. */
export function endOfTurnCleanup(s: GameState) {
  for (const id of s.endOfTurnDestroy) if (s.cards[id]) destroy(s, id);
  s.endOfTurnDestroy = [];
  s.cantAssign = [];
  s.battleMode = null;
  s.fought = [];
  s.used = {};
  s.rules = s.rules.filter((r) => r.until === 'permanent' || r.until === 'untilYourNextInfluence');
  s.silenced = s.silenced.filter((x) => x.permanent);
  s.untargetable = [];
  s.readyFighters = [];
  s.gained = [];
  s.timingSwaps = [];
  s.modifiers = s.modifiers.filter((m) => m.permanent);
}
