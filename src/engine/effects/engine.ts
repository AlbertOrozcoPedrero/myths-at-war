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
import { note, noteTargets } from '../log';
import {
  capGain,
  characterDef,
  costOf,
  defOf,
  equipmentStat,
  equipProblem,
  gainReserve,
  handLimitOf,
  hasStatic,
  hasTrait,
  isGod,
  activeStatics,
  isSilenced,
  abilitySilenced,
  locate,
  maxPowerOf,
  ownAttack,
  ownMaxPower,
  mythologyOf,
  newsStatics,
  rulesOf,
  slotsFor,
  traitsOf,
} from '../selectors';
import type { CardDef, GameState, Mythology, PlayerId, Resolving, ResolveStep } from '../types';
import { currentStep, DEFAULT_TURN, movePhase } from '../phases';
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
const DISCARD = '__discard';
const MYTH = '__myth';
const PICK_TOP = '__pickTop';
const SEARCH_HAND = '__searchHand';
const DESIGN_TOP = '__designTop';
const PAY_FROM = '__payFrom';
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
  // Lilith's Deception: for good.
  if (ability && ability.timing === 'influence' && (state.permanentTimingSwaps ?? []).includes(card)) ability = { ...ability, timing: 'confrontation' };
  // Beltane, Lunar Calendar: every resource's (or equipment's) INFLUENCE abilities are CONFRONTATION ones.
  if (ability && ability.timing === 'influence' && (d.kind === 'resource' || (d.kind === 'equipment' && !d.summon)) && rulesOf(state, 'swapKinds').some((r) => (r.rule.kinds as string[]).includes(d.kind)))
    ability = { ...ability, timing: 'confrontation' };
  if (!ability || d.kind !== 'action') return ability;
  const printed: Cost[] = [];
  if (d.timing === 'influence') {
    if (d.cost > 0) printed.push({ type: 'reserve', amount: d.cost });
  } else {
    const filter: CardFilter = { zones: ['battlefield'], ...ability.payer, who: 'you' };
    const inner: Cost = d.traits.includes('ENVIRONMENT')
      ? { type: 'split', amount: d.cost }
      : { type: 'removePower', amount: d.cost, target: { choose: filter, prompt: `Who plays ${d.name}?`, as: PAYER } };
    // The Creation of Man: its owner may pay from the reserve instead.
    printed.push(d.cost > 0 && reservePaysConfrontation(state, card) ? { type: 'orReserve', amount: d.cost, inner } : inner);
  }
  return { ...ability, costs: [...printed, ...ability.costs] };
}

/** The Creation of Man: the player holding this card has a PORTAL that lets CONFRONTATION actions be paid from the reserve. */
function reservePaysConfrontation(state: GameState, card: string): boolean {
  const loc = locate(state, card);
  if (loc.zone === 'none') return false;
  return state.players[loc.owner].pantheon.some((id) => hasStatic(state, id, 'confrontationFromReserve'));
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
    for (const o of pl.oracles) {
      if (o.cards[0]) ids.push(o.cards[0]);
      ids.push(...(o.news ?? []));
    }
    ids.push(...pl.godsDiscard, ...pl.designDiscard, ...pl.hand, ...(pl.exile ?? []));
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

/** The voodoo counter token, and how many a card carries. */
export const VOODOO = 'VOODOO COUNTER';
export function countersOn(state: GameState, id: string): number {
  return (state.cards[id]?.attachments ?? []).filter((a) => defOf(state, a).name === VOODOO).length;
}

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
    if (z === 'exile') return loc.zone === 'exile';
    if (z === 'news') return loc.zone === 'news';
    if (z === 'hand') return loc.zone === 'hand' && loc.owner === ctx.controller && id !== ctx.source;
    return loc.zone === z;
  });
  if (!inZone) return false;
  // Whose card it is is known even when it's face down (Ghoul).
  if (f.ownerOf) {
    const o = ctx.vars[f.ownerOf]?.[0];
    if (o && holder !== state.cards[o].owner) return false;
  }
  if (hidden) return true; // nothing is known about a face-down card

  const kinds = f.kinds ?? ['character'];
  if (!(kinds as string[]).includes(d.kind)) return false;
  if (f.name && d.name.toUpperCase() !== f.name.toUpperCase()) return false;
  if (f.traits && !f.traits.some((t) => hasTrait(state, id, t))) return false;
  if (f.withoutTraits && f.withoutTraits.some((t) => hasTrait(state, id, t))) return false;
  if (f.mythology && mythologyOf(state, id) !== f.mythology) return false;
  if (f.stolen !== undefined && (holder !== c.owner) !== f.stolen) return false;
  if (f.yourMythology && mythologyOf(state, id) !== state.players[ctx.controller].mythology) return false;
  if (f.god !== undefined && isGod(state, id) !== f.god) return false;
  if (f.mortal !== undefined && (d.kind === 'character' && !isGod(state, id)) !== f.mortal) return false;
  if (f.tired !== undefined && c.tired !== f.tired) return false;
  if (f.token !== undefined && !!d.token !== f.token) return false;
  if (f.maxCost !== undefined && !('cost' in d && d.cost <= amountOf(state, ctx, f.maxCost))) return false;
  if (f.minCost !== undefined && !('cost' in d && d.cost >= f.minCost)) return false;
  if (f.summon !== undefined && !(d.kind === 'equipment' && !!d.summon === f.summon)) return false;
  if (f.otherMythologyThan) {
    const o = ctx.vars[f.otherMythologyThan]?.[0];
    if (o && mythologyOf(state, o) === mythologyOf(state, id)) return false;
  }
  if (f.holderHasAsManyOracles && state.players[holder].oracles.length < state.players[ctx.controller].oracles.length) return false;
  if (f.minPower !== undefined && c.power < f.minPower) return false;
  if (f.powerAtMost !== undefined && c.power > amountOf(state, ctx, f.powerAtMost)) return false;
  if (f.maxMaxPower !== undefined && !(characterDef(state, id) && ownMaxPower(state, id) <= amountOf(state, ctx, f.maxMaxPower)))
    return false;
  if (f.drained !== undefined && (c.power === 0) !== f.drained) return false;
  if (f.moreThanHalfMax && !(characterDef(state, id) && c.power * 2 > ownMaxPower(state, id))) return false;
  if (f.foughtThisTurn !== undefined && state.fought.includes(id) !== f.foughtThisTurn) return false;
  if (f.hasAbility && !(d.effects ?? []).some(Boolean)) return false;
  if (f.not && f.not.some((v) => (v === 'self' ? id === ctx.source : ctx.vars[v]?.includes(id)))) return false;
  if (f.maxPowerVs) {
    const other = 'var' in f.maxPowerVs ? ctx.vars[f.maxPowerVs.var]?.[0] : fixedTargets(state, ctx, { ref: f.maxPowerVs.ref })?.[0];
    if (other) {
      const [mine, theirs] = [ownMaxPower(state, id), ownMaxPower(state, other)];
      const cmp = f.maxPowerVs.cmp;
      if (cmp === 'lt' ? mine >= theirs : cmp === 'le' ? mine > theirs : mine !== theirs) return false;
    }
  }
  if (f.freeSlot && c.attachments.filter((a) => slotOf(state, a) === f.freeSlot).length >= slotsFor(state, id, f.freeSlot)) return false;
  if (f.minCounters !== undefined && countersOn(state, id) < f.minCounters) return false;
  if (f.attackVs) {
    const other = fixedTargets(state, ctx, { ref: f.attackVs.ref })?.[0];
    if (other) {
      const [mine, theirs] = [ownAttack(state, id), ownAttack(state, other)];
      const cmp = f.attackVs.cmp;
      if (cmp === 'lt' ? mine >= theirs : cmp === 'le' ? mine > theirs : mine !== theirs) return false;
    }
  }
  if (f.fewerEquipmentThan && c.attachments.length >= (state.cards[ctx.source]?.attachments.length ?? 0)) return false;
  if (f.attackAboveMaxPower && !(characterDef(state, id) && ownAttack(state, id) > ownMaxPower(state, id))) return false;
  if (f.fighting !== undefined && state.players.some((pl) => pl.battlefield.includes(id)) !== f.fighting) return false;
  if (f.hasRemoved && !(state.silenced ?? []).some((x) => x.card === id && x.permanent) && !state.modifiers.some((m) => m.card === id && m.permanent && m.removeTraits))
    return false;
  if (f.created !== undefined && !!d.token !== f.created) return false;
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
  if ('distinctMythologies' in a) {
    const ids = candidates(state, ctx, a.distinctMythologies);
    return new Set(ids.map((id) => mythologyOf(state, id)).filter((m) => m !== 'gray')).size;
  }
  if ('overHandLimit' in a) return Math.max(0, state.players[ctx.controller].hand.length - handLimitOf(state, ctx.controller));
  if ('counters' in a) {
    const id = fixedTargets(state, ctx, a.counters)?.[0];
    const n = id && state.cards[id] ? countersOn(state, id) : 0;
    return a.negate ? -n : n;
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
        ? ownMaxPower(state, id)
        : a.stat === 'attack'
          ? d.kind === 'equipment'
            ? equipmentStat(state, id, 'attack')
            : ownAttack(state, id)
          : 'cost' in d
            ? d.cost + state.modifiers.reduce((sum, m) => (m.card === id ? sum + (m.cost ?? 0) : sum), 0)
            : 0;
  return cap(a.half ? Math.floor(n / 2) : n);
}

function testCondition(state: GameState, ctx: Ctx, c: Condition): boolean {
  if ('amount' in c) {
    const n = amountOf(state, ctx, c.amount);
    return (c.atLeast === undefined || n >= c.atLeast) && (c.atMost === undefined || n <= c.atMost);
  }
  if ('wonBattle' in c) return state.lastBattle?.turn === state.turn && state.lastBattle.winner === ctx.controller;
  const id = fixedTargets(state, ctx, c.card)?.[0];
  return !!id && matches(state, ctx, id, c.filter);
}

export function candidates(state: GameState, ctx: Ctx, f: CardFilter): string[] {
  return targetableCards(state).filter((id) => matches(state, ctx, id, f));
}

const allKinds = (f: CardFilter): CardFilter => ({ kinds: ALL_KINDS, ...f });

/** Cards a player may pick: The Cats of Ulthar's character can't be chosen this turn. */
export function choosable(state: GameState, ctx: Ctx, f: CardFilter): string[] {
  const tax = (id: string) => rulesOf(state, 'targetTax').reduce((n, r) => n + (r.rule.card === id ? (r.rule.amount ?? 0) : 0), 0);
  // Djakou: a card with an extra cost to target can't be chosen by a player who can't pay it.
  // Akupara: other characters' abilities can't choose it.
  const byCharacter = !!state.cards[ctx.source] && !!characterDef(state, ctx.source);
  return candidates(state, ctx, f).filter(
    (id) =>
      !(state.untargetable ?? []).includes(id) &&
      tax(id) <= state.players[ctx.controller].reserve &&
      !(byCharacter && id !== ctx.source && rulesOf(state, 'shieldFromCharacters').some((r) => r.rule.card === id)),
  );
}

/** Cards a fixed target points to (self, carrier, payer, a variable or "all"). Null if it needs a choice. */
function fixedTargets(state: GameState, ctx: Ctx, t: Target): string[] | null {
  if ('ref' in t) {
    if (t.ref === 'self') return [ctx.source];
    if (t.ref === 'payer') return ctx.vars[PAYER] ?? [];
    if (t.ref === 'enemyPantheon') return [state.players[otherPlayer(ctx.controller)].pantheonId];
    if (t.ref === 'yourPantheon') return [state.players[ctx.controller].pantheonId];
    const carrier = carrierOf(state, ctx.source);
    // A character using a copied equipment or summon ability is "this character" itself (Enlil).
    if (!carrier && state.cards[ctx.source] && characterDef(state, ctx.source)) return [ctx.source];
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
    if (v && typeof v === 'object') out.push([k, implicitTired(step, k, v as Target)]);
  }
  return out;
}

/**
 * Tiring can only choose a ready card and readying only a tired one (the user's rule, 2026-12-11),
 * for costs and effects alike, so no card has to say "ready" or "tired" for it.
 */
function implicitTired(step: Cost | Effect, key: string, t: Target): Target {
  if (key !== 'target' || !('choose' in t)) return t;
  if (step.type === 'tire') return { ...t, choose: { ...t.choose, tired: false } };
  if (step.type === 'ready') return { ...t, choose: { ...t.choose, tired: true } };
  return t;
}

/** Your fighters that can still give 1 POWER to a split cost. */
function splitOptions(state: GameState, ctx: Ctx, picks: string[]): string[] {
  return state.players[ctx.controller].battlefield.filter((id) => state.cards[id].power > picks.filter((p) => p === id).length);
}

// ---------------------------------------------------------------------------
// Can it be used?
// ---------------------------------------------------------------------------

function canPay(state: GameState, ctx: Ctx, cost: Cost): boolean {
  const dagger = daggerCard(state, ctx.controller, state.resolving ? 'pay' : 'check');
  if (cost.type === 'reserve') return dagger ? state.cards[dagger].power >= cost.amount : state.players[ctx.controller].reserve >= cost.amount;
  if (cost.type === 'orReserve') return state.players[ctx.controller].reserve >= cost.amount || canPay(state, ctx, cost.inner);
  if (cost.type === 'split') {
    const fighters = state.players[ctx.controller].battlefield;
    return fighters.length > 0 && fighters.reduce((sum, id) => sum + state.cards[id].power, 0) >= cost.amount;
  }
  if ('ref' in cost.target && cost.target.ref === 'payer' && !ctx.vars[PAYER]) return true; // checked by the payer filter
  if ('var' in cost.target && !ctx.vars[cost.target.var]) return true; // a card picked by an earlier cost
  const filter = costChoiceFilter(state, ctx, cost);
  // A choice tied to a card picked by an earlier cost (a counter on the chosen character) is checked when it comes.
  if (filter?.on && 'var' in filter.on && !ctx.vars[filter.on.var]) return true;
  if (filter) {
    const min = 'choose' in cost.target ? (cost.target.min ?? 1) : 1;
    return choosable(state, ctx, filter).length >= min;
  }
  const ids = fixedTargets(state, ctx, cost.target) ?? [];
  if (ids.length === 0) return false;
  if (cost.type === 'tire') return ids.every((id) => !state.cards[id].tired);
  if (cost.type === 'removePower') return ids.every((id) => state.cards[dagger ?? id].power >= amountOf(state, ctx, cost.amount) * (dagger ? ids.length : 1));
  return true;
}

/** Costs and targets check shared by abilities, design cards and events. */
function costsAndTargetsProblem(state: GameState, ctx: Ctx, ability: AbilityDef): string | null {
  if (ability.requires && !testCondition(state, ctx, ability.requires)) return "Its condition isn't met";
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
  const carrierCanUseTired =
    state.cards[card].attachments.some((a) => hasStatic(state, a, 'carrierUsesTired')) || rulesOf(state, 'usesTired').some((r) => r.rule.card === card);
  if (state.cards[card].tired && !ability.whileTired && !carrierCanUseTired) return 'Card is tired';
  if (loc.zone === 'attached' && hasStatic(state, card, 'onlyFromPantheon') && !state.players[player].pantheon.includes(loc.carrier))
    return 'Only while its carrier is in the pantheon';
  const silence = silenceProblem(state, card, index);
  if (silence) return silence;

  // CONFRONTATION abilities of characters work only while fighting (equipment follows its carrier).
  if (ability.timing === 'confrontation') {
    const user = loc.zone === 'attached' ? loc.carrier : card;
    if (characterDef(state, user) && !ability.fromPantheon && !state.players[player].battlefield.includes(user)) return 'Only while fighting';
  }

  const uses = state.used[usageKey(card, index)] ?? 0;
  // Hammurabi: this turn your mortals' abilities can be used once more.
  const extra = rulesOf(state, 'extraUse').some((r) => r.owner === player && characterDef(state, card) && !isGod(state, card)) ? 1 : 0;
  if (uses >= (ability.usesPerTurn ?? 1) + extra) return 'Already used this turn';

  const full = { ...ability, costs: withReserveSummed([...abilityTax(state, player, card), ...ability.costs]) };
  const ctx: Ctx = { controller: player, source: card, timing: ability.timing, vars: {}, nums: {} };
  return costsAndTargetsProblem(state, ctx, full) ?? mustTargetProblem(state, ctx, ability);
}

/** Extra costs for using an ability: the action taxes, plus Izanami's Curse on a pantheon's ability. */
function abilityTax(state: GameState, player: PlayerId, card: string): Cost[] {
  const out = actionTax(state, player);
  if (locate(state, card).zone === 'pantheonCard')
    for (const st of activeStatics(state)) if (st.ability.type === 'pantheonAbilityTax') out.push({ type: 'reserve', amount: st.ability.amount });
  return out;
}

/** Several reserve costs must be affordable together, so they are checked as one. */
function withReserveSummed(costs: Cost[]): Cost[] {
  const reserve = costs.reduce((n, c) => n + (c.type === 'reserve' ? c.amount : 0), 0);
  const rest = costs.filter((c) => c.type !== 'reserve');
  return reserve > 0 ? [{ type: 'reserve', amount: reserve }, ...rest] : rest;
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
  note(s, `P${player} pays the extra cost`);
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
  if (abilitySilenced(state, card, index)) return 'That ability is cancelled';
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
  const ability = abilityAt(state, card, playIndex(state, card));
  if (!ability) return 'That card is not playable yet';
  if (ability.unplayable) return 'No effect in a 1-vs-1 game';
  if (ability.movesFighters && rulesOf(state, 'noBattlefieldMoves').length > 0) return 'No more moves to or from the battlefield this turn';
  if (isSilenced(state, card)) return 'Cards with that name are cancelled';
  if (state.phase !== d.timing) return `Only during ${d.timing}`;
  if (state.priority !== player) return 'Not your turn to act';
  if (d.timing === 'confrontation' && state.players[player].battlefield.length === 0) return 'You need a fighter to play it';
  const full = { ...ability, costs: withReserveSummed([...actionTax(state, player), ...ability.costs]) };
  const ctx: Ctx = { controller: player, source: card, timing: d.timing, vars: {}, nums: {} };
  return costsAndTargetsProblem(state, ctx, full) ?? mustTargetProblem(state, ctx, ability);
}

/** Gajendra: the card this player's next character-targeting action must target, if any. */
function mustTargetFor(state: GameState, player: PlayerId): string | null {
  const r = rulesOf(state, 'mustTarget').find((x) => x.owner !== player && x.rule.card && state.cards[x.rule.card]);
  return r?.rule.card ?? null;
}

/** Whether an ability chooses characters as targets (its effects, not its costs). */
function targetsCharacters(ability: AbilityDef): boolean {
  return ability.effects.some((e) => targetsOf(e).some(([, t]) => 'choose' in t && (t.choose.kinds ?? ['character']).includes('character')));
}

/** Gajendra: an action that targets characters must be able to target him. */
function mustTargetProblem(state: GameState, ctx: Ctx, ability: AbilityDef): string | null {
  const must = mustTargetFor(state, ctx.controller);
  if (!must || !targetsCharacters(ability)) return null;
  const can = ability.effects.some((e) => targetsOf(e).some(([, t]) => 'choose' in t && choosable(state, ctx, t.choose).includes(must)));
  return can ? null : `Must target ${defOf(state, must).name}`;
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
  // Transformation Into Gros-Bon-Ange: confrontation actions also cost a discard.
  for (const r of rulesOf(state, 'discardTax')) if (r.rule.phase === state.phase) out.push({ type: 'discard', target: { choose: {}, prompt: 'Discard a card (extra cost)' } });
  return out;
}

/** The game before a move, to take it back (the card definitions never shrink, so they aren't copied). */
function snapshot(s: GameState): string {
  return JSON.stringify({ ...s, defs: undefined, resolving: null, pending: null });
}

/** What the players can't all see: hands, decks, oracles and the random seed. */
const hiddenPrint = (s: GameState) => JSON.stringify([s.rng, s.players.map((p) => [p.hand, p.designDeck, p.oracles])]);

/**
 * Whether the move being resolved can still be taken back (the user, 2026-12-11: cancel a played card while
 * choosing its targets, even after paying its costs). Not once a hidden card came out (a draw, a discard, a
 * reveal, a shuffle) or the opponent chose something: then it goes on.
 */
function canTakeBack(s: GameState): boolean {
  const r = s.resolving;
  if (!r?.undo || r.locked) return false;
  if (hiddenPrint(s) !== r.hidden) r.locked = true;
  return !r.locked;
}

/** Puts the game back as it was before the move (cancel). */
function takeBack(s: GameState, undo: string) {
  const before = JSON.parse(undo) as GameState;
  const defs = s.defs;
  for (const k of Object.keys(s)) delete (s as unknown as Record<string, unknown>)[k];
  Object.assign(s, before, { defs });
}

function begin(s: GameState, player: PlayerId, card: string, index: number, then: Resolving['then'], extra: Cost[] = [], undo?: string): 'done' | 'waiting' {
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
    ...(undo ? { undo, hidden: hiddenPrint(s) } : {}),
  };
  const must = then === 'alternate' ? mustTargetFor(s, player) : null;
  if (must && targetsCharacters(ability)) s.resolving.mustTarget = must;
  return advance(s);
}

/** Uses an ability of a card in play. */
export function startAbility(s: GameState, player: PlayerId, card: string, index: number): 'done' | 'waiting' {
  const undo = snapshot(s);
  const key = usageKey(card, index);
  s.used[key] = (s.used[key] ?? 0) + 1;
  note(s, `P${player} uses ${defOf(s, card).name}`, card);
  return begin(s, player, card, index, 'alternate', abilityTax(s, player, card), undo);
}

/** Plays a design card from the hand. It stays in the hand until it resolves (so cancelling keeps it). */
export function startPlayCard(s: GameState, player: PlayerId, card: string): 'done' | 'waiting' {
  const undo = snapshot(s);
  note(s, `P${player} plays ${defOf(s, card).name}`, card);
  return begin(s, player, card, playIndex(s, card), 'alternate', actionTax(s, player), undo);
}

/** The ability a design card runs when played: the first one written (a PORTAL's slot 0 is its static). */
function playIndex(state: GameState, card: string): number {
  const i = (defOf(state, card).effects ?? []).findIndex(Boolean);
  return i < 0 ? 0 : i;
}

/** Resolves an event revealed in an oracle (or waiting for "after revealing"). Its owner makes the choices. */
export function startEvent(s: GameState, player: PlayerId, card: string): 'done' | 'waiting' {
  note(s, `${defOf(s, card).name} resolves`, card);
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
function ask(s: GameState, ctx: Ctx, step: object, key: string, options: string[], isCost: boolean) {
  const holder = step as Record<string, Target>;
  const t = holder[key] as Extract<Target, { choose: CardFilter }>;
  const into = t.as ?? `_choice${s.nextId++}`;
  const must = s.resolving?.mustTarget;
  if (must && options.includes(must) && (t.choose.kinds ?? ['character']).includes('character') && !isCost) options = [must];
  const max = Math.min(t.max ?? 1, options.length);
  const min = Math.min(t.min ?? 1, max);
  const player = t.by === 'opponent' ? otherPlayer(ctx.controller) : ctx.controller;
  if (player !== ctx.controller && s.resolving) s.resolving.locked = true; // the opponent chooses: no taking it back
  const cancellable = player === ctx.controller && (isCost || canTakeBack(s));
  s.pending = { player, source: ctx.source, prompt: t.prompt, options, min, max, cancellable, into };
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
  if (isSilenced(s, id) || abilityIndexes(s, id).some((i) => abilitySilenced(s, id, i))) return true;
  if (hasTrait(s, id, 'FESTIVAL') && rulesOf(s, 'festivalsCancelled').length > 0) return true;
  // Kelpie Sighting: a NEWS on this oracle discards its events.
  const at = locate(s, id);
  if (at.zone === 'oracle' && newsStatics(s, at.owner, at.oracle).some((st) => st.type === 'oracleCancelsEvents')) return true;
  const holder = at.zone === 'oracle' ? at.owner : s.cards[id].owner;
  const once = s.rules.findIndex((r) => r.rule.kind === 'nextEventCancelled' && !(r.rule.opponent && r.owner === holder));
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

/** Takes a character out of play to make an oracle with it: its equipment is destroyed, it keeps its POWER. */
function leavePlayForOracle(s: GameState, id: string): boolean {
  const loc = locate(s, id);
  if (loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return false;
  for (const a of [...s.cards[id].attachments]) destroy(s, a);
  const pl = s.players[loc.owner];
  pl[loc.zone] = pl[loc.zone].filter((x) => x !== id);
  s.assigned = s.assigned.filter((x) => x !== id);
  s.borrowed = s.borrowed.filter((b) => b.card !== id);
  Object.assign(s.cards[id], { tired: false, attachments: [] });
  return true;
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
      if (cost.type === 'orReserve') {
        // The Creation of Man: the player picks where the printed cost comes from.
        if (!cost.from) {
          const fighter = canPay(s, ctx, cost.inner);
          const reserve = s.players[r.controller].reserve >= cost.amount;
          if (fighter && reserve) {
            s.pending = {
              player: r.controller,
              source: r.source,
              prompt: `Pay ${cost.amount} POWER from…`,
              labels: ['Your fighters', 'Your reserve'],
              cancellable: true,
              into: PAY_FROM,
            };
            return 'waiting';
          }
          cost.from = fighter ? 'fighter' : 'reserve';
        }
        const inner = cost.inner;
        // From the reserve, "your character" is still one of your fighters (picked for free).
        const replaced: Cost[] =
          cost.from === 'fighter'
            ? [inner]
            : [...(inner.type === 'removePower' ? [{ type: 'select' as const, target: inner.target }] : []), { type: 'reserve', amount: cost.amount }];
        r.steps.splice(r.steps.indexOf(step), 1, ...replaced.map((c) => ({ kind: 'cost' as const, cost: c })));
        return advance(s);
      }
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
        s.pending = { player, source, prompt: `${prompt} (${effect.left} left)`, options, min: 1, max: 1, cancellable: player === r.controller && canTakeBack(s), into: DISTRIBUTE };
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
        s.pending = { player, source, prompt: effect.prompt, labels, cancellable: player === r.controller && canTakeBack(s), into: NUMBER };
        return 'waiting';
      }
      case 'if': {
        r.steps.shift();
        const branch = testCondition(s, ctx, effect.test) ? effect.then : (effect.else ?? []);
        r.steps.unshift(...effectSteps(branch, step.source, step.controller));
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
      case 'eachPlayer': {
        // Each player in turn, you first, as if they used these effects themselves.
        r.steps.shift();
        const order = [player, otherPlayer(player)];
        r.steps.unshift(...order.flatMap((p) => effectSteps(effect.effects, source, p)));
        continue steps;
      }
      case 'discardChosen': {
        const who = playersOf(ctx, effect.player);
        const left = (effect as { _left?: number[] })._left ?? who.map((p) => Math.min(amountOf(s, { ...ctx, controller: p }, effect.amount), s.players[p].hand.length));
        (effect as { _left?: number[] })._left = left;
        const i = left.findIndex((n) => n > 0);
        if (i < 0) {
          r.steps.shift();
          continue steps;
        }
        const p = who[i];
        s.pending = { player: p, source, prompt: `Discard ${left[i] === 1 ? 'a card' : `${left[i]} cards`}`, options: [...s.players[p].hand], min: left[i], max: left[i], cancellable: false, into: `${DISCARD}:${i}` };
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
      case 'pickFromDesignTop': {
        // Red Fort of Agra: look at the top cards, draw one; the others stay on top.
        const top = s.players[player].designDeck.slice(0, effect.amount);
        if (top.length === 0) {
          r.steps.shift();
          continue steps;
        }
        s.pending = { player, source, prompt: 'Draw one of the top cards of your design deck', options: top, reveal: top, min: 1, max: 1, cancellable: false, into: PICK_TOP };
        return 'waiting';
      }
      case 'searchDesignToHand': {
        // Maneki Neko: take a matching card, then the design deck is shuffled.
        const options = s.players[player].designDeck.filter((id) => defMatches(s, id, effect.filter));
        if (options.length === 0) {
          shuffleDesignDeck(s, player);
          note(s, `P${player} finds nothing and shuffles`);
          r.steps.shift();
          continue steps;
        }
        s.pending = { player, source, prompt: 'Choose a card to put into your hand', options, reveal: options, min: 1, max: 1, cancellable: false, into: SEARCH_HAND };
        return 'waiting';
      }
      case 'discardDesignTopIf': {
        // The Turtle's Back: look at the top card; it is discarded if it is of the named kind.
        const whose = effect.player === 'you' ? player : otherPlayer(player);
        const top = s.players[whose].designDeck[0];
        if (!top) {
          r.steps.shift();
          continue steps;
        }
        const hit = effect.kinds.includes(defOf(s, top).kind);
        s.pending = { player, source, prompt: hit ? 'It is discarded' : 'It stays on top', labels: ['Done'], reveal: [top], cancellable: false, into: DESIGN_TOP };
        return 'waiting';
      }
      case 'peekDesignTop': {
        const deck = s.players[effect.player === 'opponent' ? otherPlayer(player) : player].designDeck;
        if (deck.length === 0) {
          r.steps.shift();
          continue steps;
        }
        s.pending = {
          player,
          source,
          prompt: effect.player === 'opponent' ? "Top card of your opponent's design deck" : 'Top card of your design deck',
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
    // The log shows what the card acts on, next to the card.
    noteTargets(s, ctx.source, targetsOf(effect).flatMap(([, t]) => fixedTargets(s, ctx, t) ?? []));
    if (effect.type === 'revealOracle') {
      revealOracle(s, ctx, effect.target, step);
      continue steps;
    }
    apply(s, ctx, effect);
  }

  void ctx;
  // Gajendra: the forced target is used up by this action.
  if (r.mustTarget) s.rules = s.rules.filter((x) => !(x.rule.kind === 'mustTarget' && x.owner !== r.controller));
  // A played design card goes to the design discard once it has resolved (PORTAL and NEWS cards stay in play).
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
/** Cancels one ability of a card (Wicker Man, Plague of Frogs, Gridr, Inanna). */
function cancelOneAbility(s: GameState, card: string, index: number, permanent: boolean) {
  s.silenced.push({ card, index, permanent });
  const text = defOf(s, card).abilities?.[index]?.text;
  note(s, `${defOf(s, card).name}'s ability is cancelled${text ? `: ${text}` : ''}`, card);
}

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
    case 'removeTrait': {
      const to = ids(e.target)[0];
      if (!to) return 'skip';
      const traits = traitsOf(s, to);
      if (traits.length === 0) return 'skip';
      s.pending = { ...base, prompt: `Which trait does ${defOf(s, to).name} lose?`, labels: traits, into: TRAIT };
      return 'waiting';
    }
    case 'changeMythology': {
      const to = ids(e.target)[0];
      if (!to) return 'skip';
      const inGame = [...new Set(Object.values(s.cards).map((c) => s.defs[c.defId]?.mythology).filter((m): m is Mythology => !!m && m !== 'gray'))];
      const labels = inGame.filter((m) => m !== mythologyOf(s, to)).sort();
      if (labels.length === 0) return 'skip';
      s.pending = { ...base, prompt: `New mythology for ${defOf(s, to).name}`, labels, into: MYTH };
      return 'waiting';
    }
    case 'silence': {
      // "Cancel a character's ability": one ability; with two, the player picks which. Statics stay.
      if (!e.oneAbility) return 'go';
      const to = ids(e.target)[0];
      if (!to) return 'skip';
      const printed = abilityIndexes(s, to).filter((i) => i < GAINED && !abilitySilenced(s, to, i));
      if (printed.length === 0) return 'skip';
      if (printed.length === 1) {
        cancelOneAbility(s, to, printed[0], e.duration === 'permanent');
        return 'skip';
      }
      const texts = defOf(s, to).abilities ?? [];
      s.pending = { ...base, prompt: 'Which ability is cancelled?', labels: printed.map((i) => texts[i]?.text ?? `Ability ${i + 1}`), into: `${PICK_ABILITY}:${printed.join(',')}` };
      return 'waiting';
    }
    case 'useRemovedAbility': {
      const from = ids(e.from)[0];
      if (!from) return 'skip';
      const usable = abilityIndexes(s, from).filter((i) => i < GAINED && borrowable(s, ctx, from, i, true));
      if (usable.length === 0) return 'skip';
      if (usable.length === 1) {
        runBorrowed(s, ctx, from, usable[0]);
        return 'skip';
      }
      const texts = defOf(s, from).abilities ?? [];
      s.pending = { ...base, prompt: 'Which ability?', labels: usable.map((i) => texts[i]?.text ?? `Ability ${i + 1}`), into: `${PICK_ABILITY}:${usable.join(',')}` };
      return 'waiting';
    }
    case 'peekOracle': {
      const top = ids(e.target)[0];
      if (!top) return 'skip';
      const isEvent = defOf(s, top).kind === 'event';
      if (isEvent && e.discardEvent === 'must') {
        note(s, `${defOf(s, top).name} is discarded`, top);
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
    case 'reorderDesignTop': {
      // Agastya: the top cards go back one by one, in the chosen order.
      const pl = s.players[e.player === 'opponent' ? otherPlayer(ctx.controller) : ctx.controller];
      const cards = (e.cards ??= pl.designDeck.slice(0, e.amount));
      const order = (e.order ??= []);
      const left = cards.filter((id) => !order.includes(id));
      if (left.length <= 1) {
        pl.designDeck = [...order, ...left, ...pl.designDeck.filter((id) => !cards.includes(id))];
        return 'skip';
      }
      s.pending = { ...base, prompt: `Card ${order.length + 1} from the top`, options: left, reveal: left, min: 1, max: 1, into: REORDER };
      return 'waiting';
    }
    case 'copyAbility':
    case 'borrowAbility': {
      const from = ids(e.from)[0];
      if (!from) return 'skip';
      const opts = e.type === 'borrowAbility' ? { timing: e.timing, ownUse: e.ownUse } : {};
      const usable = abilityIndexes(s, from).filter((i) => i < GAINED && borrowable(s, ctx, from, i, e.type === 'borrowAbility', opts));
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
function borrowable(s: GameState, ctx: Ctx, from: string, index: number, borrow: boolean, opts: { timing?: AbilityTiming; ownUse?: boolean } = {}): boolean {
  const ability = abilityAt(s, from, index);
  if (!ability || ability.timing === 'reveal') return false;
  if (opts.timing && ability.timing !== opts.timing) return false;
  // Laughter of the Woods: it is that card's own use, so it must still have one left.
  if (opts.ownUse && ((s.used[usageKey(from, index)] ?? 0) >= (ability.usesPerTurn ?? 1) || silenceProblem(s, from, index))) return false;
  if (!borrow) return true;
  const theirs: Ctx = { ...ctx, source: from };
  return ability.costs.every((c) => c.type !== 'split' && c.type !== 'select' && canPay(s, theirs, c));
}

/** Copy: the receiving card gains the ability this turn. Borrow: run it now with the other card as its source. */
function takeAbility(s: GameState, ctx: Ctx, e: Extract<Effect, { type: 'copyAbility' | 'borrowAbility' }>, from: string, index: number) {
  if (e.type === 'copyAbility') {
    for (const to of fixedTargets(s, ctx, e.to) ?? []) {
      s.gained.push({ card: to, from, index });
      note(s, `${defOf(s, to).name} copies an ability of ${defOf(s, from).name}`, to, from);
    }
    return;
  }
  if (e.ownUse) s.used[usageKey(from, index)] = (s.used[usageKey(from, index)] ?? 0) + 1;
  runBorrowed(s, ctx, from, index);
}

/** Runs another card's ability now, as the player using this one (that card pays its cost). */
function runBorrowed(s: GameState, ctx: Ctx, from: string, index: number) {
  const ability = abilityAt(s, from, index)!;
  note(s, `P${ctx.controller} uses ${defOf(s, from).name}'s ability`, from);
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
    note(s, `${d.name} is revealed`, top);
    if (d.kind !== 'event') continue;
    if (eventCancelled(s, top)) {
      note(s, `${d.name} is discarded without effect`, top);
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
  } else if (p.into === PICK_TOP || p.into === SEARCH_HAND) {
    const pl = s.players[r.controller];
    pl.designDeck = pl.designDeck.filter((id) => id !== cards[0]);
    pl.hand.push(cards[0]);
    if (p.into === SEARCH_HAND) {
      shuffleDesignDeck(s, r.controller);
      note(s, `P${r.controller} takes ${defOf(s, cards[0]).name} and shuffles`, cards[0]);
    } else note(s, `P${r.controller} draws a card`);
    r.steps.shift();
  } else if (p.into === REORDER) {
    const step = r.steps[0];
    if (step.kind === 'effect' && (step.effect.type === 'reorderOracle' || step.effect.type === 'reorderDesignTop')) (step.effect.order ??= []).push(cards[0]);
  } else if (p.into.startsWith(DISCARD)) {
    const step = r.steps[0];
    if (step.kind === 'effect' && step.effect.type === 'discardChosen') {
      for (const id of cards) discardFromHand(s, id);
      const left = (step.effect as { _left?: number[] })._left!;
      left[Number(p.into.split(':')[1])] = 0;
    }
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
    // Djakou: targeting its carrier with an action costs more.
    if (!r.choosingCosts && r.then === 'alternate')
      for (const t of rulesOf(s, 'targetTax'))
        if (t.rule.card && cards.includes(t.rule.card)) s.players[r.controller].reserve = Math.max(0, s.players[r.controller].reserve - t.rule.amount);
  }
  s.pending = null;
  return advance(s);
}

/** Records a labeled choice and continues. */
export function answerOption(s: GameState, option: number): 'done' | 'waiting' {
  const p = s.pending!;
  const r = s.resolving!;
  s.pending = null;
  if (p.into === PAY_FROM) {
    const st = r.steps.find((x) => x.kind === 'cost' && x.cost.type === 'orReserve' && !x.cost.from);
    if (st?.kind === 'cost' && st.cost.type === 'orReserve') st.cost.from = option === 0 ? 'fighter' : 'reserve';
    return advance(s);
  }
  const step = r.steps[0];
  const effect = step?.kind === 'effect' ? step.effect : null;
  if (p.into === 'peekDesignTop') {
    r.steps.shift();
    if (option === 1) {
      const whose = effect?.type === 'peekDesignTop' && effect.player === 'opponent' ? otherPlayer(r.controller) : r.controller;
      const deck = s.players[whose].designDeck;
      deck.push(deck.shift()!);
    }
  } else if (p.into === DESIGN_TOP && effect?.type === 'discardDesignTopIf') {
    r.steps.shift();
    const whose = effect.player === 'you' ? r.controller : otherPlayer(r.controller);
    const pl = s.players[whose];
    const top = pl.designDeck[0];
    if (top && effect.kinds.includes(defOf(s, top).kind)) {
      pl.designDeck.shift();
      pl.designDiscard.push(top);
      note(s, `${defOf(s, top).name} is discarded from P${whose}'s design deck`, top);
    }
  } else if (p.into === CHOICE && effect?.type === 'choice') {
    r.steps.shift();
    note(s, `${p.player === r.controller ? 'Chosen' : 'The opponent chooses'}: ${effect.labels[option]}`);
    r.steps.unshift(...effectSteps(effect.branches[option] ?? [], step.kind === 'effect' ? step.source : undefined, step.kind === 'effect' ? step.controller : undefined));
  } else if (p.into === NUMBER && effect?.type === 'chooseNumber') {
    r.steps.shift();
    (r.nums ??= {})[effect.into] = effect.min + option;
  } else if (effect) {
    const ctx = stepCtx(ctxOf(s), step);
    const label = p.labels?.[option] ?? '';
    r.steps.shift();
    if (p.into === TRAIT && effect.type === 'copyTrait') {
      for (const id of fixedTargets(s, ctx, effect.target) ?? []) s.modifiers.push({ card: id, addTraits: [label], permanent: true });
      note(s, `Gains the trait ${label}`);
    } else if (p.into === TRAIT && effect.type === 'removeTrait') {
      for (const id of fixedTargets(s, ctx, effect.target) ?? []) s.modifiers.push({ card: id, removeTraits: [label], permanent: effect.permanent });
      note(s, `Loses the trait ${label}`);
    } else if (p.into === MYTH && effect.type === 'changeMythology') {
      for (const id of fixedTargets(s, ctx, effect.target) ?? []) s.modifiers.push({ card: id, mythology: label as Mythology });
      note(s, `Becomes ${label}`);
    } else if (p.into.startsWith(PICK_ABILITY) && effect.type === 'silence') {
      const to = (fixedTargets(s, ctx, effect.target) ?? [])[0];
      if (to) cancelOneAbility(s, to, Number(p.into.split(':')[1].split(',')[option]), effect.duration === 'permanent');
    } else if (p.into.startsWith(PICK_ABILITY) && effect.type === 'useRemovedAbility') {
      const from = (fixedTargets(s, ctx, effect.from) ?? [])[0];
      const index = Number(p.into.split(':')[1].split(',')[option]);
      r.steps.unshift(step);
      runBorrowed(s, ctx, from, index);
      r.steps.shift();
    } else if (p.into === NAME) {
      s.silenced.push({ name: label, permanent: false });
      note(s, `Cards named ${label} are cancelled this turn`);
    } else if (p.into === PEEK && effect.type === 'peekOracle') {
      const top = (fixedTargets(s, ctx, effect.target) ?? [])[0];
      const at = top ? oracleOf(s, top) : null;
      if (top && at) {
        if (label === 'Discard it') {
          note(s, `${defOf(s, top).name} is discarded`, top);
          toDiscard(s, top);
        } else if (label === 'Put it at the bottom') {
          const o = s.players[at.player].oracles[at.index];
          o.cards = [...o.cards.filter((x) => x !== top), top];
          o.revealed = false;
        } else if (label === 'Resolve it as yours') {
          const ability = abilityAt(s, top, 0);
          const effects: Effect[] = [...(ability ? asEffects(ability) : []), { type: 'discardCard', target: { ref: 'self' } }];
          note(s, `${defOf(s, top).name} resolves for P${ctx.controller}`, top);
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
  if (r.undo) {
    takeBack(s, r.undo);
    s.moveCount = Math.max(0, (s.moveCount ?? 0) - 1); // counted just before the copy was made
    return;
  }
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
    case 'reserve': {
      const from = daggerCard(s, ctx.controller, 'pay');
      if (from) s.cards[from].power -= cost.amount;
      else s.players[ctx.controller].reserve -= cost.amount;
      return;
    }
    case 'split':
      for (const id of cost.picks ?? []) s.cards[id].power -= 1;
      return;
    case 'orReserve':
      return; // replaced by the chosen cost before anything is paid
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
      const from = daggerCard(s, ctx.controller, 'pay');
      for (const id of ids) s.cards[from ?? id].power -= n;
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
  note(s, `P${loc.owner} discards ${defOf(s, id).name}`, id);
}

/** Removes POWER from a card, unless it is protected from this player (Belenus). Returns what was removed. */
function takePower(s: GameState, ctx: Ctx, id: string, amount: number): number {
  const guarded = hasStatic(s, id, 'protected') || s.cards[id].attachments.some((a) => hasStatic(s, a, 'protectCarrier'));
  if (guarded && s.cards[id].owner !== ctx.controller) return 0;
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
      for (const id of ids()) if (canGainPower(s, id)) s.cards[id].power += n;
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
        if ((s.cantReadyUntil ?? {})[id] !== undefined) continue; // Call of the Zombie
        s.cards[id].tired = false;
        if (e.resetUses) resetUses(s, id);
      }
      break;
    case 'resetUses':
      for (const id of ids()) resetUses(s, id);
      break;
    case 'tire':
      for (const id of ids()) if (!shielded(s, id)) s.cards[id].tired = true;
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
        if (e.minZero && attack !== undefined) attack = Math.max(attack, -ownAttack(s, id));
        if (e.minZero && maxPower !== undefined) maxPower = Math.max(maxPower, -ownMaxPower(s, id));
        s.modifiers.push({
          card: id,
          attack,
          maxPower,
          addTraits: e.addTraits,
          onlyTraits: e.clearTraitsExcept,
          permanent: e.permanent,
          ...(e.untilYourNextInfluence ? { nextInfluence: s.turn } : {}),
        });
        if (e.addTraits && characterDef(s, id)) note(s, `${defOf(s, id).name} gains ${e.addTraits.join(', ')}`, id);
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
          traits: [...(e.token.slot === 'weapon' ? ['WEAPON'] : e.token.slot === 'armor' ? ['ARMOR'] : []), ...(e.token.traits ?? [])],
          statics: e.token.statics,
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
        note(s, `${defOf(s, target).name} equips ${defOf(s, found).name}`, target, found);
      }
      const shuffled = shuffle(pl.designDeck, s.rng);
      pl.designDeck = shuffled.items;
      s.rng = shuffled.state;
      break;
    }
    case 'moveToPantheon':
      for (const id of ids()) {
        const loc = locate(s, id);
        if (loc.zone !== 'oracle' && loc.zone !== 'battlefield' && loc.zone !== 'godsDiscard' && loc.zone !== 'exile') continue;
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
        if (loc.zone === 'battlefield' && (s.destroyIfReturns ?? []).includes(id)) {
          s.players[loc.owner].pantheon.push(id);
          destroy(s, id);
          continue;
        }
        if (loc.zone === 'godsDiscard') fromDiscard(s, id);
        if (loc.zone === 'exile') {
          // From an exile: to the pantheon of the player using the ability, who controls it (Maman Brigitte).
          s.players[loc.owner].exile = (s.players[loc.owner].exile ?? []).filter((x) => x !== id);
          Object.assign(s.cards[id], { power: 0, tired: false, attachments: [] });
        }
        // Back from the discard or the exile: to the pantheon of the player using the ability.
        const into: PlayerId = loc.zone === 'godsDiscard' || loc.zone === 'exile' ? ctx.controller : loc.owner;
        s.players[into].pantheon.push(id);
        if (loc.zone === 'oracle') enteredFromOracle(s, id, into, { owner: loc.owner, index: loc.oracle });
        else notePutIntoPlay(s, into, id);
        note(s, `${defOf(s, id).name} moves to the pantheon`, id);
      }
      break;
    case 'moveToBattlefield':
      if (rulesOf(s, 'noBattlefieldMoves').length > 0) break; // Anu, At the Mountains of Madness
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
        note(s, `${defOf(s, id).name} moves to the battlefield`, id);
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
          cost: e.token.cost ?? 0,
          attack: e.token.attack,
          maxPower: e.token.maxPower,
          token: true,
        };
      }
      const count = e.count === undefined ? 1 : amount(e.count);
      for (let i = 0; i < count; i++) {
        const id = `tk${s.nextId++}`;
        s.cards[id] = { id, defId, owner: ctx.controller, power: e.token.power, tired: false, attachments: [] };
        if (e.onBattlefield) {
          s.players[ctx.controller].battlefield.push(id);
          s.fought.push(id);
        } else s.players[ctx.controller].pantheon.push(id);
        if (e.as) (ctx.vars[e.as] ??= []).push(id);
        if (e.destroyAtEndOfTurn) s.endOfTurnDestroy.push(id);
        if (e.destroyAfterBattle) s.afterBattleDestroy.push(id);
        note(s, `${e.token.name} is created`, id);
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
        (s.meditated ??= []).push(c.id);
        if (!gainBlocked(s, c.id)) c.power += CONFIG.meditatePower + rulesOf(s, 'meditateBonus').reduce((sum, r) => sum + r.rule.amount, 0);
        note(s, `P${p} meditates with ${defOf(s, c.id).name}`, c.id);
      } else if (e.move === 'equip' && e.target) {
        const target = s.cards[e.target];
        s.cards[daggerCard(s, p, 'pay') ?? target.id].power -= costOf(s, e.card, target.id);
        s.players[p].hand = s.players[p].hand.filter((id) => id !== e.card);
        target.attachments.push(e.card);
        notePutIntoPlay(s, p, e.card);
        s.rules = s.rules.filter((r) => !(r.rule.kind === 'nextEquipDiscount' && r.owner === p)); // Olaus Wormius: used up
        note(s, `P${p} equips ${defOf(s, e.card).name} on ${defOf(s, target.id).name}`, e.card, target.id);
      } else if (e.move === 'assign') {
        (s.assignCosts ??= {})[e.card] = assignCost(s, e.card, p, true);
        s.assigned.push(e.card);
      }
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
      else for (const id of (fixedTargets(s, ctx, e.to) ?? []).slice(0, 1)) if (!gainBlocked(s, id)) s.cards[id].power += n;
      break;
    }
    case 'rehand': {
      const pl = s.players[ctx.controller];
      const n = pl.hand.length;
      pl.designDiscard.push(...pl.hand);
      pl.hand = [];
      pl.hand.push(...pl.designDeck.splice(0, Math.max(0, n - e.less)));
      note(s, `P${ctx.controller} discards ${n} cards and draws ${pl.hand.length}`);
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
      if (defMatches(s, top, e.filter)) {
        pl.hand.push(pl.designDeck.shift()!);
        note(s, `P${ctx.controller} reveals ${d.name} and takes it`, top);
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
        note(s, `${defOf(s, id).name} returns to its owner's hand`, id);
      }
      break;
    case 'moveEquipment': {
      const eq = (fixedTargets(s, ctx, e.equipment) ?? [])[0];
      const to = (fixedTargets(s, ctx, e.to) ?? [])[0];
      const loc = eq ? locate(s, eq) : null;
      if (!eq || !to || loc?.zone !== 'attached' || loc.carrier === to || equipProblem(s, eq, to, true)) break;
      s.cards[loc.carrier].attachments = s.cards[loc.carrier].attachments.filter((x) => x !== eq);
      s.cards[to].attachments.push(eq);
      note(s, `${defOf(s, eq).name} moves to ${defOf(s, to).name}`, eq, to);
      break;
    }
    case 'untargetable':
      s.untargetable.push(...ids());
      break;
    case 'silence':
      for (const id of ids()) {
        // Always-on abilities can't be cancelled or removed, on any card (the user, 2026-12-11: Loka's meditation,
        // Underworld's discount, a character's "can't meditate"…): only the abilities it uses, one by one; with
        // none, nothing happens.
        const used = abilityIndexes(s, id).filter((i) => !abilitySilenced(s, id, i));
        for (const i of used) s.silenced.push({ card: id, index: i, permanent: e.duration === 'permanent' });
        if (used.length) note(s, `${defOf(s, id).name}'s abilities are ${e.duration === 'permanent' ? 'removed' : 'cancelled'}`, id);
      }
      break;
    case 'rule': {
      const rule = cloneJson(e.rule);
      // A rule aimed at one card (Djakou, Alhazred's Lamp, Akupara) remembers which card.
      if (e.target) (rule as { card?: string }).card = (fixedTargets(s, ctx, e.target) ?? [])[0];
      if (!e.target && (rule.kind === 'mustTarget' || (rule.kind === 'nextAssignCost' && rule.after === 'self'))) {
        if (rule.kind === 'mustTarget') rule.card = ctx.source;
        else rule.after = ctx.source;
      }
      s.rules.push({ rule, owner: ctx.controller, turn: s.turn, until: e.duration });
      break;
    }
    case 'swapTiming':
      if (e.permanent) (s.permanentTimingSwaps ??= []).push(...ids());
      else s.timingSwaps.push(...ids());
      break;
    case 'rebuildOracles': {
      // Pandora's Box: every card left in your oracles is shuffled and dealt into new face-down oracles.
      const pl = s.players[ctx.controller];
      const cards = pl.oracles.flatMap((o) => o.cards);
      for (const o of pl.oracles) for (const n of o.news ?? []) s.players[s.cards[n].owner].designDiscard.push(n); // NEWS leave with their oracle
      for (const id of cards) Object.assign(s.cards[id], { power: 0, tired: false });
      const shuffled = shuffle(cards, s.rng);
      s.rng = shuffled.state;
      pl.oracles = Array.from({ length: e.count }, () => ({ cards: [] as string[], revealed: false }));
      shuffled.items.forEach((id, i) => pl.oracles[i % e.count].cards.push(id));
      note(s, `P${ctx.controller} deals ${cards.length} cards into ${e.count} new oracles`);
      break;
    }
    case 'newOracle': {
      // From a discard; or a card in play (Return to the Origin), which keeps its POWER and goes to its owner's oracles face-up.
      const fromPlay = ids().filter((id) => leavePlayForOracle(s, id));
      const cards = [...ids().filter((id) => !fromPlay.includes(id) && fromDiscard(s, id)), ...fromPlay];
      const groups = e.each ? cards.map((id) => [id]) : cards.length ? [cards] : [];
      for (const g of groups) {
        const shuffled = shuffle(g, s.rng);
        s.rng = shuffled.state;
        const inPlay = g.every((id) => fromPlay.includes(id));
        const owner = inPlay ? s.cards[g[0]].owner : ctx.controller;
        s.players[owner].oracles.push({ cards: shuffled.items, revealed: inPlay });
      }
      if (groups.length) note(s, `P${ctx.controller} creates ${groups.length === 1 ? 'a new oracle' : `${groups.length} new oracles`}`);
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
        note(s, `An oracle is split in two`);
      }
      break;
    case 'discardOracle':
      for (const id of ids()) {
        const at = oracleOf(s, id);
        if (!at) continue;
        const o = s.players[at.player].oracles[at.index];
        for (const c of [...o.cards]) toDiscard(s, c);
        note(s, `An oracle is discarded`);
      }
      break;
    case 'discardOracleTop':
      for (const id of ids()) {
        note(s, `${defOf(s, id).name} is discarded from an oracle`, id);
        toDiscard(s, id);
      }
      break;
    case 'putUnderOracle': {
      const card = (fixedTargets(s, ctx, e.card) ?? [])[0];
      const top = (fixedTargets(s, ctx, e.oracle) ?? [])[0];
      const at = top ? oracleOf(s, top) : null;
      if (!card || !at || !fromDiscard(s, card)) break;
      s.players[at.player].oracles[at.index].cards.push(card);
      note(s, `${defOf(s, card).name} goes under an oracle`, card);
      break;
    }
    case 'takeControl':
      for (const id of ids()) takeControl(s, ctx, id, e.until, e.noDestroy);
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
      note(s, `${defOf(s, to).name} takes ${defOf(s, eq).name}`, to, eq);
      break;
    }
    case 'copyMaxPower': {
      const from = (fixedTargets(s, ctx, e.from) ?? [])[0];
      if (!from) break;
      for (const id of fixedTargets(s, ctx, e.to) ?? []) s.modifiers.push({ card: id, maxPower: ownMaxPower(s, from) - ownMaxPower(s, id) });
      break;
    }
    case 'peekOracle':
    case 'reorderOracle':
    case 'reorderDesignTop':
    case 'copyAbility':
    case 'borrowAbility':
    case 'moveToBattlefieldOwnerPicksArmy':
      break; // asked in afterTargetsQuestion
    case 'destroyAfterBattle':
      s.afterBattleDestroy.push(...ids());
      break;
    case 'destroyAtEndOfTurn':
      if (e.ifAssigned) (s.destroyIfAssigned ??= []).push(...ids());
      else s.endOfTurnDestroy.push(...ids());
      break;
    case 'destroyIfReturns':
      (s.destroyIfReturns ??= []).push(...ids());
      break;
    case 'fillPower':
      for (const id of ids()) if (!gainBlocked(s, id)) s.cards[id].power = Math.max(s.cards[id].power, maxPowerOf(s, id));
      break;
    case 'preventAssign':
      s.cantAssign.push(...ids());
      break;
    case 'becomeActive':
      s.active = ctx.controller;
      note(s, `P${ctx.controller} becomes the active player`);
      break;
    case 'battleMode':
      s.battleMode = { mode: e.mode, card: ctx.source };
      break;
    // ---- ERA II ----
    case 'exile':
      for (const id of ids()) toExile(s, id, e.to === 'you' ? ctx.controller : s.cards[id].owner);
      break;
    case 'voodoo':
      for (const id of ids()) putCounters(s, id, amount(e.amount), ctx.controller);
      break;
    case 'putIntoPlay': {
      const pl = s.players[ctx.controller];
      if (!pl.hand.includes(ctx.source)) break;
      pl.hand = pl.hand.filter((x) => x !== ctx.source);
      pl.pantheon.push(ctx.source);
      note(s, `${defOf(s, ctx.source).name} stays in P${ctx.controller}'s pantheon`, ctx.source);
      break;
    }
    case 'putOnOracle': {
      const top = ids()[0];
      const at = top ? oracleOf(s, top) : null;
      const pl = s.players[ctx.controller];
      if (!at || !pl.hand.includes(ctx.source)) break;
      pl.hand = pl.hand.filter((x) => x !== ctx.source);
      (s.players[at.player].oracles[at.index].news ??= []).push(ctx.source);
      note(s, `${defOf(s, ctx.source).name} is put on an oracle of P${at.player}`, ctx.source);
      break;
    }
    case 'eachPlayer':
    case 'discardChosen':
    case 'removeTrait':
    case 'changeMythology':
    case 'useRemovedAbility':
      break; // handled in advance() / afterTargetsQuestion
    case 'swapStats':
      for (const id of ids()) {
        const b = e.stats[1];
        const isEq = defOf(s, id).kind === 'equipment';
        const va = isEq ? equipmentStat(s, id, 'attack') : ownAttack(s, id);
        const vb = b === 'cost' ? amountOf(s, { ...ctx, vars: { ...ctx.vars, _swap: [id] } }, { stat: 'cost', of: { var: '_swap' } }) : isEq ? equipmentStat(s, id, 'maxPower') : ownMaxPower(s, id);
        s.modifiers.push({ card: id, attack: vb - va, ...(b === 'cost' ? { cost: va - vb } : { maxPower: va - vb }), permanent: e.permanent });
        note(s, `${defOf(s, id).name} swaps its numbers`, id);
      }
      break;
    case 'copyAttack': {
      const from = (fixedTargets(s, ctx, e.from) ?? [])[0];
      if (!from) break;
      for (const id of fixedTargets(s, ctx, e.to) ?? []) s.modifiers.push({ card: id, attack: ownAttack(s, from) - ownAttack(s, id) });
      break;
    }
    case 'restore':
      for (const id of ids()) {
        s.silenced = s.silenced.filter((x) => x.card !== id);
        s.modifiers = s.modifiers.filter((m) => !(m.card === id && m.removeTraits));
        note(s, `${defOf(s, id).name} gets back what it lost`, id);
      }
      break;
    case 'becomeCopy': {
      const from = (fixedTargets(s, ctx, e.from) ?? [])[0];
      if (!from) break;
      for (const id of ids()) {
        if (!(s.copies ??= []).some((c) => c.card === id)) s.copies.push({ card: id, defId: s.cards[id].defId });
        s.cards[id].defId = s.cards[from].defId;
        note(s, `A character becomes a copy of ${defOf(s, from).name}`, from);
      }
      break;
    }
    case 'equipFrom': {
      const eq = (fixedTargets(s, ctx, e.equipment) ?? [])[0];
      const to = (fixedTargets(s, ctx, e.to) ?? [])[0];
      if (!eq || !to || equipProblem(s, eq, to, !!e.free)) break;
      const loc = locate(s, eq);
      if (loc.zone === 'hand') s.players[loc.owner].hand = s.players[loc.owner].hand.filter((x) => x !== eq);
      else if (!fromDiscard(s, eq)) break;
      if (!e.free) s.cards[to].power -= costOf(s, eq, to);
      s.cards[to].attachments.push(eq);
      notePutIntoPlay(s, ctx.controller, eq);
      note(s, `${defOf(s, to).name} equips ${defOf(s, eq).name}`, to, eq);
      break;
    }
    case 'transfers':
      for (const p of playersOf(ctx, e.player)) {
        if (e.permanent) {
          const extra = (s.extraMoves ??= [0, 0]);
          extra[p] += e.amount;
        } else s.rules.push({ rule: { kind: 'moves', amount: e.amount }, owner: p, turn: s.turn, until: 'turn' });
        // During this player's distribution, the moves left change right away.
        if (s.oracleStep?.player === p) s.oracleStep.movesLeft = Math.max(0, s.oracleStep.movesLeft + e.amount);
      }
      break;
    case 'raiseWinPower':
      s.winPowerBonus = (s.winPowerBonus ?? 0) + e.amount;
      note(s, `GOD OF GODS now needs ${CONFIG.winPower + s.winPowerBonus} POWER`);
      break;
    case 'phaseOrder':
      if (e.when === 'nextTurn') s.nextTurnOrder = movePhase(s.nextTurnOrder ?? DEFAULT_TURN, e.move, e);
      else {
        // The next phase is the one after the current phase in the new order.
        const order = s.turnOrder ?? DEFAULT_TURN;
        const moved = movePhase(order, e.move, e, currentStep(s));
        if (moved === order) {
          note(s, 'That phase has already been played');
          break;
        }
        s.turnOrder = moved;
      }
      note(s, `The phase order changes: ${(e.when === 'nextTurn' ? s.nextTurnOrder! : s.turnOrder!).join(', ')}`);
      break;
    case 'mark': {
      if (e.as === 'cantReady') {
        // Readies again at next turn's Reorganization.
        for (const id of ids()) (s.cantReadyUntil ??= {})[id] = s.turn + 1;
        break;
      }
      const list = { drainedFighter: 'drainedFighters', noAttack: 'noAttack', noReady: 'noReady', stayOnBattlefield: 'stayOnBattlefield' } as const;
      const key = list[e.as];
      (s[key] ??= []).push(...ids());
      break;
    }
    case 'hideOracle':
      for (const id of ids()) {
        const at = oracleOf(s, id);
        if (at) s.players[at.player].oracles[at.index].revealed = false;
      }
      break;
    case 'bottomToTop':
      for (const id of ids()) {
        const at = oracleOf(s, id);
        if (!at) continue;
        const o = s.players[at.player].oracles[at.index];
        if (o.cards.length < 2) continue;
        o.cards.unshift(o.cards.pop()!);
        o.revealed = false;
        note(s, `A card moves from the bottom to the top of an oracle`);
      }
      break;
    case 'extraActions':
      s.extraActions = { player: ctx.controller, left: e.amount };
      break;
  }
}

/** Libations: this turn only characters that meditated can gain POWER. */
/** A card outside play (in a deck) matches a filter's kind, slot and traits. */
function defMatches(s: GameState, id: string, f: CardFilter): boolean {
  const d = defOf(s, id);
  return (
    (f.kinds ?? ALL_KINDS).includes(d.kind) &&
    (!f.slot || (d.kind === 'equipment' && (d.summon ? 'summon' : d.slot) === f.slot)) &&
    (!f.traits || f.traits.some((tr) => d.traits.includes(tr)))
  );
}

function shuffleDesignDeck(s: GameState, player: PlayerId) {
  const pl = s.players[player];
  const shuffled = shuffle(pl.designDeck, s.rng);
  pl.designDeck = shuffled.items;
  s.rng = shuffled.state;
}

/**
 * Ritual Dagger: the card that pays the POWER costs of this player's INFLUENCE action, if any.
 * `check` (is the next action affordable?): a rule not used yet. `pay`: the rule the current action took.
 */
export function daggerCard(state: GameState, player: PlayerId, when: 'check' | 'pay'): string | null {
  if (state.phase !== 'influence') return null;
  const r = rulesOf(state, 'payNextFromCard').find(
    (x) => x.owner === player && (when === 'check' ? x.rule.spent === undefined : x.rule.spent === state.moveCount),
  );
  const card = r?.rule.card;
  return card && state.cards[card] && locate(state, card).zone !== 'none' ? card : null;
}

/** A player starts an INFLUENCE action: the Ritual Dagger rule it uses is spent, an older one is gone. */
export function startInfluenceAction(s: GameState, player: PlayerId) {
  if (s.phase !== 'influence') return;
  s.rules = s.rules.filter((r) => !(r.rule.kind === 'payNextFromCard' && r.owner === player && r.rule.spent !== undefined));
  for (const r of rulesOf(s, 'payNextFromCard')) if (r.owner === player) r.rule.spent = s.moveCount;
}

/** Votive Axe: this card can't gain POWER this turn. */
export function gainBlocked(s: GameState, id: string): boolean {
  return rulesOf(s, 'noGain').some((r) => r.rule.card === id);
}

function canGainPower(s: GameState, id: string): boolean {
  if (gainBlocked(s, id)) return false;
  if (rulesOf(s, 'gainOnlyMeditating').length === 0) return true;
  return (s.meditated ?? []).includes(id);
}

/**
 * What a character pays to be assigned now: 1, changed by lasting rules
 * (Protection of Orochi, Ishtar's Gaze, Kawataro, Moctezuma). With `use`, "next character" rules are used up.
 */
export function assignCost(s: GameState, id: string, player: PlayerId, use = false): number {
  const ctx: Ctx = { controller: player, source: id, timing: 'influence', vars: {}, nums: {} };
  let cost = CONFIG.assignmentCost;
  for (const r of rulesOf(s, 'assignCost')) {
    if (r.rule.filter && !matches(s, ctx, id, { zones: ['pantheon', 'battlefield'], ...r.rule.filter })) continue;
    if (r.rule.foreign && mythologyOf(s, id) === s.players[player].mythology) continue;
    cost += r.rule.amount;
  }
  // Sword of the Moon: one card's assignment cost changes.
  for (const r of rulesOf(s, 'cardAssignCost')) if (r.rule.card === id) cost += r.rule.amount;
  for (const r of rulesOf(s, 'nextAssignCost')) {
    if (r.rule.after) continue; // Kawataro: waiting for its card to be assigned
    if (r.rule.own && r.owner !== player) continue;
    if (r.rule.filter && !matches(s, { ...ctx, controller: r.owner }, id, { zones: ['pantheon', 'battlefield'], ...r.rule.filter })) continue;
    cost += r.rule.amount;
    if (use) r.rule.count -= 1;
  }
  if (use) {
    s.rules = s.rules.filter((r) => !(r.rule.kind === 'nextAssignCost' && r.rule.count <= 0));
    // Kawataro: once it is assigned, the next character assigned pays more.
    for (const r of rulesOf(s, 'nextAssignCost')) if (r.rule.after === id) delete r.rule.after;
  }
  return Math.max(0, cost);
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
  if (loc.zone === 'news') {
    // A NEWS card leaves its oracle for its owner's design discard.
    const o = pl.oracles[loc.oracle];
    o.news = (o.news ?? []).filter((x) => x !== id);
    note(s, `${defOf(s, id).name} is destroyed`, id);
    destroyLoose(s, id);
    return;
  }
  if (loc.zone !== 'attached' && loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return; // not in play
  const neutral: Ctx = { controller: loc.owner, source: '', timing: 'influence', vars: {}, nums: {} };
  const ruleSaves = rulesOf(s, 'indestructible').some((r) => matches(s, neutral, id, { zones: ['pantheon', 'battlefield'], ...r.rule.filter }));
  const auraSaves = activeStatics(s).some(
    (st) => st.owner === loc.owner && st.ability.type === 'indestructibleAura' && matches(s, neutral, id, { zones: ['pantheon', 'battlefield'], ...st.ability.filter }),
  );
  const cloaked = c.attachments.some((a) => hasStatic(s, a, 'carrierIndestructible'));
  // Freya's Spell: the player who took it can't destroy it while they hold it.
  const spelled = s.borrowed.some((b) => b.card === id && b.noDestroy);
  if (hasStatic(s, id, 'indestructible') || ruleSaves || auraSaves || cloaked || spelled || shielded(s, id)) {
    note(s, `${defOf(s, id).name} can't be destroyed`, id);
    return;
  }
  if (loc.zone === 'attached') s.cards[loc.carrier].attachments = s.cards[loc.carrier].attachments.filter((x) => x !== id);
  else if (loc.zone === 'pantheon' || loc.zone === 'battlefield') {
    pl.pantheon = pl.pantheon.filter((x) => x !== id);
    pl.battlefield = pl.battlefield.filter((x) => x !== id);
  }
  note(s, `${defOf(s, id).name} is destroyed`, id);
  s.assigned = s.assigned.filter((x) => x !== id);
  if (characterDef(s, id)) {
    if (s.lastKnown) delete s.lastKnown[id]; // destroyed before this turn and back since: today's numbers
    (s.lastKnown ??= {})[id] = { attack: ownAttack(s, id), maxPower: ownMaxPower(s, id) };
  }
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
  note(s, `${defOf(s, id).name} fights for P${army}`, id);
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
  note(s, `${defOf(s, id).name} returns to P${b.owner}`, id);
}

/** Puk: a character taken "until your next move" comes back once that player makes another move. */
export function returnAfterMove(s: GameState) {
  for (const b of [...s.borrowed]) if (b.until === 'nextMove' && s.moveCount > b.move) returnBorrowed(s, b.card);
}

/** Camelot, Couger: some characters can't be controlled by another player. */
function uncontrollable(s: GameState, id: string, holder: PlayerId): boolean {
  if (rulesOf(s, 'uncontrollable').some((r) => r.owner === holder) && characterDef(s, id)) return true;
  return activeStatics(s).some(
    (st) => st.owner === holder && st.ability.type === 'uncontrollable' && (!st.ability.traits || st.ability.traits.some((tr) => hasTrait(s, id, tr))),
  );
}

/** Moves a card in play to another player's side (its owner stays the same). */
function takeControl(s: GameState, ctx: Ctx, id: string, until: 'permanent' | 'nextMove' | 'confrontation', noDestroy?: boolean) {
  const loc = locate(s, id);
  if (loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return;
  if (loc.owner === ctx.controller || uncontrollable(s, id, loc.owner)) return;
  const from = s.players[loc.owner];
  from[loc.zone] = from[loc.zone].filter((x) => x !== id);
  s.players[ctx.controller][loc.zone].push(id);
  s.assigned = s.assigned.filter((x) => x !== id);
  if (until !== 'permanent')
    s.borrowed.push({ card: id, owner: loc.owner, by: ctx.controller, until, zone: loc.zone, move: s.moveCount, ...(noDestroy ? { noDestroy } : {}) });
  if (loc.zone === 'battlefield' && !s.fought.includes(id)) s.fought.push(id);
  note(s, `P${ctx.controller} takes control of ${defOf(s, id).name}`, id);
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
  if (d.kind === 'equipment' || d.kind === 'action') pl.designDiscard.push(id);
  else pl.godsDiscard.push(id);
}

/** Shield: an equipment whose carrier also carries a Shield can't be tired or destroyed. */
function shielded(s: GameState, id: string): boolean {
  const loc = locate(s, id);
  if (loc.zone !== 'attached') return false;
  return s.cards[loc.carrier].attachments.some((a) => a !== id && hasStatic(s, a, 'shieldOthers'));
}

/** Moves a card into an exile, from a discard or from play. */
function toExile(s: GameState, id: string, player: PlayerId) {
  const loc = locate(s, id);
  if (loc.zone === 'godsDiscard' || loc.zone === 'designDiscard') fromDiscard(s, id);
  else if (loc.zone === 'pantheon' || loc.zone === 'battlefield') {
    const pl = s.players[loc.owner];
    pl.pantheon = pl.pantheon.filter((x) => x !== id);
    pl.battlefield = pl.battlefield.filter((x) => x !== id);
    for (const a of s.cards[id].attachments) destroyLoose(s, a);
    s.modifiers = s.modifiers.filter((m) => m.card !== id);
    Object.assign(s.cards[id], { power: 0, tired: false, attachments: [] });
  } else return;
  if (defOf(s, id).token) {
    delete s.cards[id];
    return;
  }
  (s.players[player].exile ??= []).push(id);
  note(s, `${defOf(s, id).name} is exiled`, id);
}

/** Puts voodoo counters on a character. */
export function putCounters(s: GameState, id: string, n: number, owner: PlayerId) {
  const defId = 'token:voodoo';
  s.defs[defId] ??= {
    id: defId,
    kind: 'equipment',
    name: VOODOO,
    era: 2,
    mythology: 'voodoo',
    traits: ['VOODOO'],
    slot: 'other',
    cost: 0,
    attack: -1,
    maxPower: 0,
    token: true,
    statics: [{ type: 'destroyOnWin' }],
    abilities: [{ timing: 'static', text: 'Destroy this card if you win a confrontation.' }],
  };
  if (!s.cards[id] || !characterDef(s, id)) return;
  for (let i = 0; i < n; i++) {
    const tk = `tk${s.nextId++}`;
    s.cards[tk] = { id: tk, defId, owner, power: 0, tired: false, attachments: [] };
    s.cards[id].attachments.push(tk);
  }
  if (n > 0) note(s, `${defOf(s, id).name} gets ${n === 1 ? 'a voodoo counter' : `${n} voodoo counters`}`, id);
}

/** Records a card put into play (Ishtar's Healing counts a GOD, a mortal, a weapon and a summon in one turn). */
export function notePutIntoPlay(s: GameState, player: PlayerId, id: string) {
  const d = defOf(s, id);
  const kind = d.kind === 'character' ? (isGod(s, id) ? 'god' : 'mortal') : d.kind === 'equipment' ? (d.summon ? 'summon' : d.slot === 'weapon' ? 'weapon' : null) : null;
  if (!kind) return;
  const list = ((s.putIntoPlay ??= [[], []])[player] ??= []);
  if (!list.includes(kind)) list.push(kind);
  if (list.length === 4 && !list.includes('paid'))
    for (const st of activeStatics(s))
      if (st.owner === player && st.ability.type === 'fourKinds') {
        list.push('paid');
        gainReserve(s, player, st.ability.amount);
        note(s, `P${player} gains ${st.ability.amount} POWER (${defOf(s, st.card).name})`, st.card);
      }
}

/** A character entering play from an oracle: Franky enters tired; Yoruba Tradition gives a voodoo counter. */
export function enteredFromOracle(s: GameState, id: string, player: PlayerId, oracle: { owner: PlayerId; index: number }) {
  if (hasStatic(s, id, 'entersTired')) s.cards[id].tired = true;
  const yoruba = (s.players[oracle.owner].oracles[oracle.index]?.news ?? []).find(
    (n) => !isSilenced(s, n) && (defOf(s, n).statics ?? []).some((st) => st.type === 'oracleVoodoo'),
  );
  if (yoruba && characterDef(s, id)) putCounters(s, id, 1, s.cards[yoruba].owner);
  notePutIntoPlay(s, player, id);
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
  // Sale of the Soul: only if it went to the battlefield this turn.
  for (const id of s.destroyIfAssigned ?? []) if (s.cards[id] && s.fought.includes(id)) destroy(s, id);
  s.destroyIfAssigned = [];
  s.destroyIfReturns = [];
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
  s.modifiers = s.modifiers.filter((m) => m.permanent || m.nextInfluence !== undefined);
  delete s.lastKnown;
  s.drainedFighters = [];
  s.noAttack = [];
  s.meditated = [];
  s.putIntoPlay = [[], []];
  s.assignCosts = {};
  s.extraActions = null;
  // Soul Transfer: copies turn back into their own card.
  for (const c of s.copies ?? []) if (s.cards[c.card]) s.cards[c.card].defId = c.defId;
  s.copies = [];
}
