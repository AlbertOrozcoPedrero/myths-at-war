/**
 * Runs abilities written in the effect language (./types.ts).
 *
 * Using an ability: first every chosen cost target is picked (can be
 * cancelled: nothing is paid yet), then all costs are paid, then effects run
 * in order. Whenever a step needs a choice, the engine stores a PendingChoice
 * and stops; the answer (choose / chooseOption) continues from there.
 * All functions here work on an already-cloned state.
 */
import { costOf, defOf, equipProblem, hasTrait, isGod, locate } from '../selectors';
import { shuffle } from '../rng';
import type { CardDef, GameState, PlayerId } from '../types';
import type { AbilityDef, CardFilter, Cost, Effect, PlayerRef, Target } from './types';

interface Ctx {
  controller: PlayerId;
  source: string;
  vars: Record<string, string[]>;
}

const otherPlayer = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
const playerOf = (ctx: Ctx, ref: PlayerRef) => (ref === 'you' ? ctx.controller : otherPlayer(ctx.controller));
const usageKey = (card: string, ability: number) => `${card}:${ability}`;

export function abilityAt(state: GameState, card: string, index: number): AbilityDef | null {
  return defOf(state, card).effects?.[index] ?? null;
}

function carrierOf(state: GameState, id: string): string | null {
  const loc = locate(state, id);
  return loc.zone === 'attached' ? loc.carrier : null;
}

// ---------------------------------------------------------------------------
// Filters and targets
// ---------------------------------------------------------------------------

/** Every card that could be a target: cards in play, their attachments and face-up oracle tops. */
function targetableCards(state: GameState): string[] {
  const ids: string[] = [];
  for (const pl of state.players) {
    for (const id of [...pl.pantheon, ...pl.battlefield]) ids.push(id, ...state.cards[id].attachments);
    for (const o of pl.oracles) if (o.revealed && o.cards[0]) ids.push(o.cards[0]);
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
  const zones = f.zones ?? ['pantheon', 'battlefield'];
  const inZone = zones.some((z) => (z === 'oracle' ? loc.zone === 'oracle' && loc.top : loc.zone === z));
  if (!inZone) return false;

  if (f.traits && !f.traits.some((t) => hasTrait(state, id, t))) return false;
  if (f.mythology && d.mythology !== f.mythology) return false;
  if (f.god !== undefined && isGod(state, id) !== f.god) return false;
  if (f.mortal !== undefined && (d.kind === 'character' && !isGod(state, id)) !== f.mortal) return false;
  if (f.tired !== undefined && c.tired !== f.tired) return false;
  if (f.maxCost !== undefined && !('cost' in d && d.cost <= f.maxCost)) return false;
  if (f.minPower !== undefined && c.power < f.minPower) return false;
  if (f.freeSlot) {
    const taken = c.attachments.some((a) => {
      const ad = defOf(state, a);
      return ad.kind === 'equipment' && ad.slot === f.freeSlot;
    });
    if (taken) return false;
  }
  return true;
}

export function candidates(state: GameState, ctx: Ctx, f: CardFilter): string[] {
  return targetableCards(state).filter((id) => matches(state, ctx, id, f));
}

/** Cards a fixed target points to (self, carrier, a variable or "all"). Null if it needs a choice. */
function fixedTargets(state: GameState, ctx: Ctx, t: Target): string[] | null {
  if ('ref' in t) {
    if (t.ref === 'self') return [ctx.source];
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
  if (cost.type === 'select' && 'choose' in cost.target) return cost.target.choose;
  return null;
}

const targetOf = (step: Cost | Effect): Target | null => ('target' in step ? step.target : null);

// ---------------------------------------------------------------------------
// Can it be used?
// ---------------------------------------------------------------------------

function canPay(state: GameState, ctx: Ctx, cost: Cost): boolean {
  if (cost.type === 'reserve') return state.players[ctx.controller].reserve >= cost.amount;
  const filter = costChoiceFilter(cost);
  if (filter) return candidates(state, ctx, filter).length > 0;
  const ids = fixedTargets(state, ctx, cost.target) ?? [];
  if (ids.length === 0) return false;
  if (cost.type === 'select') return true;
  if (cost.type === 'tire') return ids.every((id) => !state.cards[id].tired);
  return ids.every((id) => state.cards[id].power >= cost.amount);
}

/** Returns why the ability can't be used now, or null. */
export function abilityProblem(state: GameState, player: PlayerId, card: string, index: number): string | null {
  const ability = abilityAt(state, card, index);
  if (!ability) return 'That ability is not available yet';
  if (state.pending || state.resolving) return 'Finish the current choice first';
  if (state.phase !== ability.timing) return `Only during ${ability.timing}`;
  if (state.priority !== player) return 'Not your turn to act';

  const loc = locate(state, card);
  const owner =
    loc.zone === 'pantheonCard' || loc.zone === 'pantheon' || loc.zone === 'battlefield' || loc.zone === 'attached' ? loc.owner : null;
  if (owner !== player) return 'Only your cards in play can use abilities';
  if (state.cards[card].tired && !ability.whileTired) return 'Card is tired';

  const uses = state.used[usageKey(card, index)] ?? 0;
  if (uses >= (ability.usesPerTurn ?? 1)) return 'Already used this turn';

  const ctx: Ctx = { controller: player, source: card, vars: {} };
  for (const cost of ability.costs) if (!canPay(state, ctx, cost)) return "Can't pay the cost";
  for (const e of ability.effects) {
    const t = targetOf(e);
    if (t && 'choose' in t && candidates(state, ctx, t.choose).length === 0) return 'No valid target';
    if (e.type === 'searchEquip') {
      const found = findInDesignDeck(state, player, e.name);
      if (!found) return `No ${e.name} in your design deck`;
      const target = (fixedTargets(state, ctx, e.target) ?? [])[0];
      const problem = target ? equipProblem(state, found, target) : null;
      if (problem) return problem;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Resolving
// ---------------------------------------------------------------------------

export function startAbility(s: GameState, player: PlayerId, card: string, index: number): 'done' | 'waiting' {
  const ability = abilityAt(s, card, index)!;
  const key = usageKey(card, index);
  s.used[key] = (s.used[key] ?? 0) + 1;
  s.resolving = {
    controller: player,
    source: card,
    ability: index,
    steps: [
      ...ability.costs.map((cost) => ({ kind: 'cost' as const, cost: structuredCloneJson(cost) })),
      ...ability.effects.map((effect) => ({ kind: 'effect' as const, effect: structuredCloneJson(effect) })),
    ],
    choosingCosts: true,
    vars: {},
    then: 'alternate',
  };
  s.log.push(`P${player} uses ${defOf(s, card).name}`);
  return advance(s);
}

const structuredCloneJson = <T>(v: T): T => JSON.parse(JSON.stringify(v));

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
  const ctx: Ctx = { controller: r.controller, source: r.source, vars: r.vars };

  if (r.choosingCosts) {
    for (const step of r.steps) {
      if (step.kind !== 'cost') continue;
      const filter = costChoiceFilter(step.cost);
      if (filter && 'target' in step.cost) {
        ask(s, step.cost, candidates(s, ctx, filter), true);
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
  s.resolving = null;
  return 'done';
}

/** Records the chosen cards and continues. */
export function answerChoice(s: GameState, cards: string[]): 'done' | 'waiting' {
  const p = s.pending!;
  s.resolving!.vars[p.into] = cards;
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

/** Cancels an ability while its cost targets are being chosen (nothing was paid). */
export function cancelAbility(s: GameState) {
  const r = s.resolving!;
  const key = usageKey(r.source, r.ability);
  s.used[key] = Math.max(0, (s.used[key] ?? 1) - 1);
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
  if (cost.type === 'select') return;
  if (cost.type === 'reserve') {
    s.players[ctx.controller].reserve -= cost.amount;
    return;
  }
  for (const id of fixedTargets(s, ctx, cost.target) ?? []) {
    if (cost.type === 'tire') s.cards[id].tired = true;
    else s.cards[id].power -= cost.amount;
  }
}

function apply(s: GameState, ctx: Ctx, e: Effect) {
  const ids = () => fixedTargets(s, ctx, (e as { target: Target }).target) ?? [];
  switch (e.type) {
    case 'gainReserve':
      s.players[playerOf(ctx, e.player)].reserve += e.amount;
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
      for (const id of ids()) s.cards[id].power = Math.max(0, s.cards[id].power - e.amount);
      break;
    case 'ready':
      for (const id of ids()) {
        s.cards[id].tired = false;
        if (e.resetUses) for (const k of Object.keys(s.used)) if (k.startsWith(`${id}:`)) delete s.used[k];
      }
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
        if (loc.zone !== 'oracle') continue;
        const oracle = s.players[loc.owner].oracles[loc.oracle];
        oracle.cards.splice(loc.top ? 0 : oracle.cards.indexOf(id), 1);
        if (loc.top) oracle.revealed = false;
        if (defOf(s, id).kind === 'resource') s.cards[id].power = 0;
        s.players[loc.owner].pantheon.push(id);
        s.log.push(`${defOf(s, id).name} enters the pantheon`);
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
  }
}

/** Destroys a card in play: it leaves play with its attachments. Tokens vanish; other cards go to their discard. */
export function destroy(s: GameState, id: string) {
  const c = s.cards[id];
  if (!c) return;
  const pl = s.players[c.owner];
  pl.pantheon = pl.pantheon.filter((x) => x !== id);
  pl.battlefield = pl.battlefield.filter((x) => x !== id);
  s.assigned = s.assigned.filter((x) => x !== id);
  s.modifiers = s.modifiers.filter((m) => m.card !== id);
  for (const a of c.attachments) {
    if (defOf(s, a).token) delete s.cards[a];
    else s.players[s.cards[a].owner].designDiscard.push(a);
  }
  c.attachments = [];
  if (defOf(s, id).token) delete s.cards[id];
  else pl.godsDiscard.push(id);
}

/** End of turn: uses reset and "until end of turn" changes end. */
export function endOfTurnCleanup(s: GameState) {
  for (const id of s.endOfTurnDestroy) destroy(s, id);
  s.endOfTurnDestroy = [];
  s.used = {};
  s.modifiers = s.modifiers.filter((m) => m.permanent);
}

