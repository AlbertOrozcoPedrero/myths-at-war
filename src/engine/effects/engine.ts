/**
 * Runs abilities written in the effect language (./types.ts).
 *
 * The same machinery runs card abilities, action cards played from the hand
 * and events revealed in an oracle: costs first (every chosen cost target is
 * picked before anything is paid, so it can be cancelled), then effects in
 * order. Whenever a step needs a choice, the engine stores a PendingChoice and
 * stops; the answer (choose / chooseOption) continues from there.
 * All functions here work on an already-cloned state.
 */
import { shuffle } from '../rng';
import { characterDef, costOf, defOf, equipProblem, gainReserve, hasStatic, hasTrait, isGod, locate, maxPowerOf } from '../selectors';
import type { CardDef, GameState, PlayerId, Resolving } from '../types';
import type { AbilityDef, AbilityTiming, CardFilter, Cost, Effect, PlayerRef, Target } from './types';

interface Ctx {
  controller: PlayerId;
  source: string;
  timing: AbilityTiming;
  vars: Record<string, string[]>;
}

const otherPlayer = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
const playerOf = (ctx: Ctx, ref: PlayerRef) => (ref === 'you' ? ctx.controller : otherPlayer(ctx.controller));
const usageKey = (card: string, ability: number) => `${card}:${ability}`;
const SPLIT = '__split';
const PAYER = 'payer';

/**
 * The full ability at an index. Action cards also get their printed cost:
 * INFLUENCE actions pay from the reserve, CONFRONTATION actions are paid by
 * one of your fighters (the payer), ENVIRONMENT ones split among your fighters.
 */
export function abilityAt(state: GameState, card: string, index: number): AbilityDef | null {
  const d = defOf(state, card);
  const ability = d.effects?.[index] ?? null;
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

function carrierOf(state: GameState, id: string): string | null {
  const loc = locate(state, id);
  return loc.zone === 'attached' ? loc.carrier : null;
}

// ---------------------------------------------------------------------------
// Filters and targets
// ---------------------------------------------------------------------------

/** Every card that could be a target: cards in play, their attachments, face-up oracle tops and gods discards. */
function targetableCards(state: GameState): string[] {
  const ids: string[] = [];
  for (const pl of state.players) {
    for (const id of [...pl.pantheon, ...pl.battlefield]) ids.push(id, ...state.cards[id].attachments);
    for (const o of pl.oracles) if (o.revealed && o.cards[0]) ids.push(o.cards[0]);
    ids.push(...pl.godsDiscard);
  }
  return ids;
}

export function matches(state: GameState, ctx: Ctx, id: string, f: CardFilter): boolean {
  const c = state.cards[id];
  const d: CardDef = defOf(state, id);
  const who = f.who ?? 'any';
  if (who === 'you' && c.owner !== ctx.controller) return false;
  if (who === 'enemy' && c.owner === ctx.controller) return false;

  const kinds = f.kinds ?? ['character'];
  if (!(kinds as string[]).includes(d.kind)) return false;

  let loc = locate(state, id);
  if (loc.zone === 'attached') loc = locate(state, loc.carrier); // equipment is where its carrier is
  const zones = f.zones ?? (ctx.timing === 'confrontation' ? ['battlefield'] : ['pantheon', 'battlefield']);
  const inZone = zones.some((z) =>
    z === 'oracle' ? loc.zone === 'oracle' && loc.top : z === 'discard' ? loc.zone === 'godsDiscard' : loc.zone === z,
  );
  if (!inZone) return false;

  if (f.traits && !f.traits.some((t) => hasTrait(state, id, t))) return false;
  if (f.withoutTraits && f.withoutTraits.some((t) => hasTrait(state, id, t))) return false;
  if (f.mythology && d.mythology !== f.mythology) return false;
  if (f.god !== undefined && isGod(state, id) !== f.god) return false;
  if (f.mortal !== undefined && (d.kind === 'character' && !isGod(state, id)) !== f.mortal) return false;
  if (f.tired !== undefined && c.tired !== f.tired) return false;
  if (f.maxCost !== undefined && !('cost' in d && d.cost <= f.maxCost)) return false;
  if (f.minPower !== undefined && c.power < f.minPower) return false;
  if (f.maxMaxPower !== undefined && !(characterDef(state, id) && maxPowerOf(state, id) <= f.maxMaxPower)) return false;
  if (f.drained !== undefined && (c.power === 0) !== f.drained) return false;
  if (f.moreThanHalfMax && !(characterDef(state, id) && c.power * 2 > maxPowerOf(state, id))) return false;
  if (f.not && f.not.some((v) => ctx.vars[v]?.includes(id))) return false;
  if (f.maxPowerVs) {
    const other = ctx.vars[f.maxPowerVs.var]?.[0];
    if (other) {
      const [mine, theirs] = [maxPowerOf(state, id), maxPowerOf(state, other)];
      if (f.maxPowerVs.cmp === 'lt' ? mine >= theirs : mine > theirs) return false;
    }
  }
  const slotOf = (a: string) => {
    const ad = defOf(state, a);
    return ad.kind === 'equipment' ? (ad.summon ? 'summon' : ad.slot) : null;
  };
  if (f.freeSlot && c.attachments.some((a) => slotOf(a) === f.freeSlot)) return false;
  if (f.carries && !c.attachments.some((a) => slotOf(a) === f.carries)) return false;
  return true;
}

export function candidates(state: GameState, ctx: Ctx, f: CardFilter): string[] {
  return targetableCards(state).filter((id) => matches(state, ctx, id, f));
}

/** Cards a fixed target points to (self, carrier, payer, a variable or "all"). Null if it needs a choice. */
function fixedTargets(state: GameState, ctx: Ctx, t: Target): string[] | null {
  if ('ref' in t) {
    if (t.ref === 'self') return [ctx.source];
    if (t.ref === 'payer') return ctx.vars[PAYER] ?? [];
    const carrier = carrierOf(state, ctx.source);
    return carrier ? [carrier] : [];
  }
  if ('var' in t) return ctx.vars[t.var] ?? [];
  if ('all' in t) return candidates(state, ctx, t.all);
  return t.as && ctx.vars[t.as] ? ctx.vars[t.as] : null;
}

/** A cost's own target, with the implicit condition that makes it payable. */
function costChoiceFilter(cost: Cost): CardFilter | null {
  if (cost.type === 'tire' && 'choose' in cost.target) return { ...cost.target.choose, tired: false };
  if (cost.type === 'removePower' && 'choose' in cost.target) return { ...cost.target.choose, minPower: cost.amount };
  if ((cost.type === 'select' || cost.type === 'destroy') && 'choose' in cost.target) return cost.target.choose;
  return null;
}

const targetOf = (step: Cost | Effect): Target | null => ('target' in step ? step.target : null);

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
  const filter = costChoiceFilter(cost);
  if (filter) return candidates(state, ctx, filter).length > 0;
  const ids = fixedTargets(state, ctx, cost.target) ?? [];
  if (ids.length === 0) return false;
  if (cost.type === 'select' || cost.type === 'destroy') return true;
  if (cost.type === 'tire') return ids.every((id) => !state.cards[id].tired);
  return ids.every((id) => state.cards[id].power >= cost.amount);
}

/** Costs and targets check shared by abilities, action cards and events. */
function costsAndTargetsProblem(state: GameState, ctx: Ctx, ability: AbilityDef): string | null {
  for (const cost of ability.costs) if (!canPay(state, ctx, cost)) return "Can't pay the cost";
  for (const e of ability.effects) {
    const t = targetOf(e);
    if (t && 'choose' in t && candidates(state, ctx, t.choose).length === 0) return 'No valid target';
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
  const owner =
    loc.zone === 'pantheonCard' || loc.zone === 'pantheon' || loc.zone === 'battlefield' || loc.zone === 'attached' ? loc.owner : null;
  if (owner !== player) return 'Only your cards in play can use abilities';
  if (state.cards[card].tired && !ability.whileTired) return 'Card is tired';

  // CONFRONTATION abilities of characters work only while fighting (equipment follows its carrier).
  if (ability.timing === 'confrontation') {
    const user = loc.zone === 'attached' ? loc.carrier : card;
    if (characterDef(state, user) && !state.players[player].battlefield.includes(user)) return 'Only while fighting';
  }

  const uses = state.used[usageKey(card, index)] ?? 0;
  if (uses >= (ability.usesPerTurn ?? 1)) return 'Already used this turn';

  return costsAndTargetsProblem(state, { controller: player, source: card, timing: ability.timing, vars: {} }, ability);
}

/** Returns why an action card in your hand can't be played now, or null. */
export function playProblem(state: GameState, player: PlayerId, card: string): string | null {
  if (!state.players[player].hand.includes(card)) return 'Card is not in your hand';
  const d = defOf(state, card);
  if (d.kind !== 'action') return 'Not an action card';
  const ability = abilityAt(state, card, 0);
  if (!ability) return 'That card is not playable yet';
  if (state.phase !== d.timing) return `Only during ${d.timing}`;
  if (state.priority !== player) return 'Not your turn to act';
  if (d.timing === 'confrontation' && state.players[player].battlefield.length === 0) return 'You need a fighter to play it';
  return costsAndTargetsProblem(state, { controller: player, source: card, timing: d.timing, vars: {} }, ability);
}

// ---------------------------------------------------------------------------
// Resolving
// ---------------------------------------------------------------------------

function begin(s: GameState, player: PlayerId, card: string, index: number, then: Resolving['then']): 'done' | 'waiting' {
  const ability = abilityAt(s, card, index)!;
  s.resolving = {
    controller: player,
    source: card,
    ability: index,
    steps: [
      ...ability.costs.map((cost) => ({ kind: 'cost' as const, cost: cloneJson(cost) })),
      ...ability.effects.map((effect) => ({ kind: 'effect' as const, effect: cloneJson(effect) })),
    ],
    choosingCosts: true,
    vars: {},
    then,
  };
  return advance(s);
}

/** Uses an ability of a card in play. */
export function startAbility(s: GameState, player: PlayerId, card: string, index: number): 'done' | 'waiting' {
  const key = usageKey(card, index);
  s.used[key] = (s.used[key] ?? 0) + 1;
  s.log.push(`P${player} uses ${defOf(s, card).name}`);
  return begin(s, player, card, index, 'alternate');
}

/** Plays an action card from the hand. It stays in the hand until it resolves (so cancelling keeps it). */
export function startPlayCard(s: GameState, player: PlayerId, card: string): 'done' | 'waiting' {
  s.log.push(`P${player} plays ${defOf(s, card).name}`);
  return begin(s, player, card, 0, 'alternate');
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
    then: 'battle',
  };
  return advance(s);
}

const cloneJson = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const ctxOf = (s: GameState): Ctx => {
  const r = s.resolving!;
  const ability = abilityAt(s, r.source, r.ability);
  const timing: AbilityTiming = r.then === 'battle' ? 'confrontation' : (ability?.timing ?? 'influence');
  return { controller: r.controller, source: r.source, timing, vars: r.vars };
};

/** Asks the controller to pick one card for a step's target, then rewrites the target to point at the answer. */
function ask(s: GameState, step: { target: Target }, options: string[], cancellable: boolean) {
  const r = s.resolving!;
  const t = step.target as Extract<Target, { choose: CardFilter }>;
  const into = t.as ?? `_choice${s.nextId++}`;
  s.pending = { player: r.controller, source: r.source, prompt: t.prompt, options, min: 1, max: 1, cancellable, into };
  step.target = { var: into };
}

/** Continues the ability until it finishes or needs a choice. */
export function advance(s: GameState): 'done' | 'waiting' {
  const r = s.resolving!;
  const ctx = ctxOf(s);

  if (r.choosingCosts) {
    for (const step of r.steps) {
      if (step.kind !== 'cost') continue;
      const cost = step.cost;
      if (cost.type === 'split') {
        const picks = (cost.picks ??= []);
        if (picks.length >= cost.amount) continue;
        s.pending = {
          player: r.controller,
          source: r.source,
          prompt: `Choose a fighter to pay 1 POWER (${picks.length + 1} of ${cost.amount})`,
          options: splitOptions(s, ctx, picks),
          min: 1,
          max: 1,
          cancellable: true,
          into: SPLIT,
        };
        return 'waiting';
      }
      const filter = costChoiceFilter(cost);
      if (filter && 'target' in cost) {
        ask(s, cost, candidates(s, ctx, filter), true);
        return 'waiting';
      }
    }
    for (const step of r.steps) if (step.kind === 'cost') pay(s, ctx, step.cost);
    r.steps = r.steps.filter((st) => st.kind !== 'cost');
    r.choosingCosts = false;
  }

  while (r.steps.length > 0) {
    const step = r.steps[0];
    if (step.kind !== 'effect') throw new Error('Cost step after costs were paid');
    const effect = step.effect;
    const t = targetOf(effect);
    if (t && 'choose' in t && !(t.as && ctx.vars[t.as])) {
      const options = candidates(s, ctx, t.choose);
      if (options.length === 0) {
        r.steps.shift(); // nothing to target: this part does nothing
        continue;
      }
      ask(s, effect as { target: Target }, options, false);
      return 'waiting';
    }
    if (effect.type === 'peekDesignTop') {
      const deck = s.players[r.controller].designDeck;
      if (deck.length === 0) {
        r.steps.shift();
        continue;
      }
      s.pending = {
        player: r.controller,
        source: r.source,
        prompt: 'Top card of your design deck',
        labels: ['Keep it on top', 'Put it at the bottom'],
        reveal: [deck[0]],
        cancellable: false,
        into: 'peekDesignTop',
      };
      return 'waiting';
    }
    r.steps.shift();
    apply(s, ctx, effect);
  }

  // A played action card goes to the design discard once it has resolved.
  const pl = s.players[r.controller];
  if (pl.hand.includes(r.source)) {
    pl.hand = pl.hand.filter((id) => id !== r.source);
    pl.designDiscard.push(r.source);
  }
  s.resolving = null;
  return 'done';
}

/** Records the chosen cards and continues. */
export function answerChoice(s: GameState, cards: string[]): 'done' | 'waiting' {
  const p = s.pending!;
  const r = s.resolving!;
  if (p.into === SPLIT) {
    const step = r.steps.find((st) => st.kind === 'cost' && st.cost.type === 'split' && (st.cost.picks?.length ?? 0) < st.cost.amount);
    if (step && step.kind === 'cost' && step.cost.type === 'split') step.cost.picks!.push(...cards);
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
  if (p.into === 'peekDesignTop') {
    r.steps.shift();
    if (option === 1) {
      const deck = s.players[r.controller].designDeck;
      deck.push(deck.shift()!);
    }
  }
  return advance(s);
}

/** Cancels an ability (or a card being played) while its cost targets are being chosen (nothing was paid). */
export function cancelAbility(s: GameState) {
  const r = s.resolving!;
  const key = usageKey(r.source, r.ability);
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
  for (const id of fixedTargets(s, ctx, cost.target) ?? []) {
    if (cost.type === 'tire') s.cards[id].tired = true;
    else if (cost.type === 'destroy') destroy(s, id);
    else s.cards[id].power -= cost.amount;
  }
}

function apply(s: GameState, ctx: Ctx, e: Effect) {
  const ids = () => fixedTargets(s, ctx, (e as { target: Target }).target) ?? [];
  switch (e.type) {
    case 'gainReserve':
      gainReserve(s, playerOf(ctx, e.player), e.amount);
      break;
    case 'loseReserve': {
      const pl = s.players[playerOf(ctx, e.player)];
      pl.reserve = Math.max(0, pl.reserve - e.amount);
      break;
    }
    case 'addPower':
      for (const id of ids()) s.cards[id].power += e.amount;
      break;
    case 'removePower':
      // An effect removes whatever is there (a cost must be paid in full).
      for (const id of ids()) {
        if (hasStatic(s, id, 'protected') && s.cards[id].owner !== ctx.controller) continue; // Belenus
        s.cards[id].power = Math.max(0, s.cards[id].power - e.amount);
      }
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
    case 'draw': {
      const pl = s.players[ctx.controller];
      pl.hand.push(...pl.designDeck.splice(0, e.amount));
      break;
    }
    case 'modify':
      for (const id of ids())
        s.modifiers.push({ card: id, attack: e.attack, maxPower: e.maxPower, addTraits: e.addTraits, permanent: e.permanent });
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
        if (loc.zone === 'oracle') {
          const oracle = s.players[loc.owner].oracles[loc.oracle];
          oracle.cards.splice(oracle.cards.indexOf(id), 1);
          if (loc.top) oracle.revealed = false;
          if (defOf(s, id).kind === 'resource') s.cards[id].power = 0;
        } else if (loc.zone === 'battlefield') {
          if (hasStatic(s, id, 'immovableFromBattlefield')) continue;
          s.players[loc.owner].battlefield = s.players[loc.owner].battlefield.filter((x) => x !== id);
        } else continue;
        s.players[loc.owner].pantheon.push(id);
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
      const id = `tk${s.nextId++}`;
      s.cards[id] = { id, defId, owner: ctx.controller, power: e.token.power, tired: false, attachments: [] };
      s.players[ctx.controller].pantheon.push(id);
      if (e.destroyAtEndOfTurn) s.endOfTurnDestroy.push(id);
      s.log.push(`${e.token.name} is created`);
      break;
    }
    case 'destroy':
      for (const id of ids()) destroy(s, id);
      break;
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
  const pl = s.players[c.owner];
  if (loc.zone !== 'attached' && loc.zone !== 'pantheon' && loc.zone !== 'battlefield') return; // not in play
  if (hasStatic(s, id, 'indestructible')) {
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
  s.used = {};
  s.modifiers = s.modifiers.filter((m) => m.permanent);
}
