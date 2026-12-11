import { CONFIG, movesForTurn } from '../config';
import { nextRandom } from './rng';
import { note, notePhase } from './log';
import {
  actingPlayers,
  armyAttack,
  card,
  characterDef,
  controllerOf,
  costOf,
  defOf,
  equipProblem,
  gainReserve,
  movesWithStatics,
  isForeign,
  locate,
  hasStatic,
  hasTrait,
  maxPowerOf,
  other,
  rulesOf,
  handLimitOf,
  winPower,
} from './selectors';
import {
  abilityAt,
  abilityIndexes,
  abilityProblem,
  advance,
  assignCost,
  enteredFromOracle,
  answerChoice,
  answerOption,
  cancelAbility,
  destroy,
  endOfTurnCleanup,
  eventCancelled,
  playProblem,
  returnAfterMove,
  startMove,
  taxProblem,
  returnBorrowed,
  reserveEachTurn,
  startAbility,
  startBattleStep,
  startEvent,
  startPlayCard,
  VOODOO,
  daggerCard,
  startInfluenceAction,
} from './effects/engine';
import type { BattleMode, Effect } from './effects/types';
import type { Action, GameState, PlayerId } from './types';

/** The normal order of a turn's phases; reorganization always comes last. */
import { currentStep, DEFAULT_TURN } from './phases';
export { DEFAULT_TURN };

export class EngineError extends Error {}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** Returns why an action is illegal, or null if it is legal. */
export function validate(state: GameState, action: Action): string | null {
  if (state.phase === 'gameOver') return 'The game is over';
  if (!actingPlayers(state).includes(action.player)) return 'Not your turn to act';
  const me = state.players[action.player];

  // While a choice is pending, only answering it (or cancelling) is allowed.
  const pending = state.pending;
  if (pending) {
    switch (action.type) {
      case 'choose': {
        if (!pending.options) return 'Pick one of the options';
        const ok = action.cards.every((c) => pending.options!.includes(c)) && new Set(action.cards).size === action.cards.length;
        if (!ok) return 'Not a valid choice';
        if (action.cards.length < (pending.min ?? 1) || action.cards.length > (pending.max ?? 1)) return 'Wrong number of cards';
        return null;
      }
      case 'chooseOption':
        return pending.labels && action.option >= 0 && action.option < pending.labels.length ? null : 'Not a valid option';
      case 'cancel':
        return pending.cancellable ? null : "This can't be cancelled now";
      default:
        return 'Finish the current choice first';
    }
  }
  // Lahamu and Lahmu: a player with no actions left this phase can only pass.
  if (['useAbility', 'playCard', 'meditate', 'equip', 'assign'].includes(action.type) && rulesOf(state, 'actionCap').some((r) => r.rule.phase === state.phase && r.rule.left[action.player] <= 0))
    return 'No actions left this phase';

  switch (action.type) {
    case 'offer': {
      if (state.phase !== 'offer') return 'Not the offer phase';
      const { offerMin, offerMax, offerPaidFromReserve } = CONFIG.setup;
      if (!Number.isInteger(action.amount) || action.amount < offerMin || action.amount > offerMax)
        return `Offer must be ${offerMin}–${offerMax}`;
      if (offerPaidFromReserve && action.amount > me.reserve) return 'Not enough POWER';
      return null;
    }

    case 'chooseFirst':
      return state.phase === 'chooseFirst' ? null : 'Not choosing who starts';

    case 'distribute': {
      if (state.phase !== 'oracle' || !state.oracleStep) return 'Not the distribution phase';
      const oracle = me.oracles[action.oracle];
      if (!oracle || !oracle.revealed || oracle.cards.length === 0) return 'No revealed card there';
      if (state.oracleStep.movesLeft <= 0) return 'No moves left';
      if (me.reserve <= 0) return 'No POWER in the reserve';
      return null;
    }

    case 'resetDistribution':
      if (state.phase !== 'oracle' || !state.oracleStep) return 'Not the distribution phase';
      return state.oracleStep.placed.some((n) => n > 0) ? null : 'Nothing to reset';

    case 'confirmDistribution':
      return state.phase === 'oracle' ? null : 'Not the distribution phase';

    case 'discardOracle': {
      const step = state.oracleStep;
      if (state.phase !== 'oracle' || !step) return 'Not the distribution phase';
      if (step.discardUsed) return 'Only one oracle discard per turn';
      const oracle = me.oracles.find((o) => o.revealed && o.cards[0] === action.card);
      if (!oracle) return 'Not a face-up card in your oracles';
      if (card(state, action.card).power > 0) return 'It has POWER on it';
      return null;
    }

    case 'meditate': {
      // Loka: its owner's characters can meditate in CONFRONTATION too.
      const loka = state.phase === 'confrontation' && hasStatic(state, me.pantheonId, 'meditateInConfrontation');
      if (state.phase !== 'influence' && !loka) return 'Only during influence';
      // With Loka in CONFRONTATION, characters on the battlefield meditate too (the user, 2026-12-11).
      if (!me.pantheon.includes(action.card) && !(loka && me.battlefield.includes(action.card))) return 'Card is not in your pantheon';
      if (!characterDef(state, action.card)) return 'Only characters can meditate';
      if (card(state, action.card).tired) return 'Card is tired';
      if (rulesOf(state, 'noMeditate').some((r) => !r.rule.card)) return 'No one can meditate this turn';
      if (rulesOf(state, 'noMeditate').some((r) => r.rule.card === action.card)) return "This character can't meditate this turn";
      if (hasStatic(state, action.card, 'noMeditate')) return "This character can't meditate";
      return taxProblem(state, action.player, action.card);
    }

    case 'equip': {
      if (state.phase !== 'influence') return 'Only during influence';
      if (!me.hand.includes(action.card)) return 'Card is not in your hand';
      if (defOf(state, action.card).kind !== 'equipment') return 'Not equipment';
      if (!me.pantheon.includes(action.target) || !characterDef(state, action.target))
        return 'Target must be one of your characters in the pantheon';
      // Ritual Dagger: the cost comes from the dagger's character instead.
      const dagger = daggerCard(state, action.player, 'check');
      if (dagger && card(state, dagger).power < costOf(state, action.card, action.target)) return 'Not enough POWER on the Ritual Dagger character';
      return equipProblem(state, action.card, action.target, !!dagger) ?? taxProblem(state, action.player, action.card);
    }

    case 'assign': {
      if (state.phase !== 'assignment') return 'Only during assignment';
      if (!me.pantheon.includes(action.card) || !characterDef(state, action.card))
        return 'Must be one of your characters in the pantheon';
      if (state.assigned.includes(action.card)) return 'Already assigned';
      if (state.cantAssign.includes(action.card)) return "Can't be assigned this turn";
      if (hasStatic(state, action.card, 'cannotAssign')) return "This character can't be assigned";
      if (rulesOf(state, 'assignNeedsReserve').some((r) => me.reserve < r.rule.amount)) return 'Not enough POWER in your reserve to assign';
      const c = card(state, action.card);
      if (c.tired) return 'Tired characters cannot be assigned';
      if (c.power <= 0) return 'Characters need POWER to fight';
      if (c.power < assignCost(state, action.card, action.player)) return 'Not enough POWER to be assigned';
      return taxProblem(state, action.player, action.card);
    }

    case 'pass':
      return ['influence', 'assignment', 'confrontation'].includes(state.phase)
        ? null
        : 'Cannot pass now';

    case 'useAbility':
      return abilityProblem(state, action.player, action.card, action.ability);

    case 'playCard':
      return playProblem(state, action.player, action.card);

    case 'choose':
    case 'chooseOption':
    case 'cancel':
      return 'Nothing to choose';
  }
}

/** Every legal action for a player right now (used by bots and the UI). */
export function legalActions(state: GameState, player: PlayerId): Action[] {
  const me = state.players[player];
  const candidates: Action[] = [];
  if (state.pending) {
    if (state.pending.player !== player) return [];
    const { options = [], min = 1, max = 1 } = state.pending;
    if (min <= 1 && max >= 1) for (const c of options) candidates.push({ type: 'choose', player, cards: [c] });
    if (min === 0) candidates.push({ type: 'choose', player, cards: [] });
    // Several cards at once: the first ones, and each window of that size (enough for bots).
    if (max > 1)
      for (let i = 0; i + max <= options.length; i++) candidates.push({ type: 'choose', player, cards: options.slice(i, i + max) });
    if (min > 1 && max > min)
      for (let i = 0; i + min <= options.length; i++) candidates.push({ type: 'choose', player, cards: options.slice(i, i + min) });
    (state.pending.labels ?? []).forEach((_, i) => candidates.push({ type: 'chooseOption', player, option: i }));
    if (state.pending.cancellable) candidates.push({ type: 'cancel', player });
    return candidates.filter((a) => validate(state, a) === null);
  }
  switch (state.phase) {
    case 'offer':
      for (let a = CONFIG.setup.offerMin; a <= CONFIG.setup.offerMax; a++)
        candidates.push({ type: 'offer', player, amount: a });
      break;
    case 'chooseFirst':
      candidates.push({ type: 'chooseFirst', player, goFirst: true }, { type: 'chooseFirst', player, goFirst: false });
      break;
    case 'oracle':
      me.oracles.forEach((_, i) => candidates.push({ type: 'distribute', player, oracle: i }));
      for (const o of me.oracles) if (o.revealed && o.cards[0]) candidates.push({ type: 'discardOracle', player, card: o.cards[0] });
      candidates.push({ type: 'resetDistribution', player }, { type: 'confirmDistribution', player });
      break;
    case 'influence':
      for (const id of me.pantheon) candidates.push({ type: 'meditate', player, card: id });
      for (const h of me.hand)
        for (const t of me.pantheon) candidates.push({ type: 'equip', player, card: h, target: t });
      candidates.push(...abilityActions(state, player));
      for (const h of me.hand) candidates.push({ type: 'playCard', player, card: h });
      candidates.push({ type: 'pass', player });
      break;
    case 'assignment':
      for (const id of me.pantheon) candidates.push({ type: 'assign', player, card: id });
      candidates.push({ type: 'pass', player });
      break;
    case 'confrontation':
      for (const id of [...me.pantheon, ...me.battlefield]) candidates.push({ type: 'meditate', player, card: id });
      candidates.push(...abilityActions(state, player));
      for (const h of me.hand) candidates.push({ type: 'playCard', player, card: h });
      candidates.push({ type: 'pass', player });
      break;
    case 'gameOver':
      break;
  }
  return candidates.filter((a) => validate(state, a) === null);
}

/** Every ability of a player's cards in play (and their pantheon card), legal or not. */
function abilityActions(state: GameState, player: PlayerId): Action[] {
  const pl = state.players[player];
  const sources = [pl.pantheonId];
  for (const id of [...pl.pantheon, ...pl.battlefield]) sources.push(id, ...state.cards[id].attachments);
  // Abilities that work from the discard pile (Bennu).
  for (const id of pl.godsDiscard) if ((defOf(state, id).effects ?? []).some((e) => e?.fromDiscard)) sources.push(id);
  const out: Action[] = [];
  for (const card of sources)
    for (const ability of abilityIndexes(state, card))
      if (abilityAt(state, card, ability)?.timing === state.phase) out.push({ type: 'useAbility', player, card, ability });
  return out;
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** Applies one action and returns the new state. The input state is never changed. */
export function applyAction(state: GameState, action: Action): GameState {
  const error = validate(state, action);
  if (error) throw new EngineError(error);
  const s = clone(state);
  const p = action.player;
  const me = s.players[p];
  if (['useAbility', 'playCard', 'meditate', 'equip', 'assign'].includes(action.type)) {
    s.moveCount += 1;
    // Lahamu and Lahmu: one of this player's last actions of the phase.
    for (const r of rulesOf(s, 'actionCap')) if (r.rule.phase === s.phase) r.rule.left[p] = Math.max(0, r.rule.left[p] - 1);
    startInfluenceAction(s, p); // Ritual Dagger
  }

  switch (action.type) {
    case 'offer': {
      s.offers[p] = action.amount;
      if (s.offers[0] !== null && s.offers[1] !== null) resolveOffers(s);
      break;
    }

    case 'chooseFirst':
      startGame(s, action.goFirst ? p : other(p));
      break;

    case 'distribute': {
      const step = s.oracleStep!;
      const top = me.oracles[action.oracle].cards[0];
      s.cards[top].power += 1;
      me.reserve -= 1;
      step.movesLeft -= 1;
      step.placed[action.oracle] += 1;
      break;
    }

    case 'resetDistribution': {
      const step = s.oracleStep!;
      step.placed.forEach((n, i) => {
        if (n === 0) return;
        s.cards[me.oracles[i].cards[0]].power -= n;
        me.reserve += n;
        step.movesLeft += n;
        step.placed[i] = 0;
      });
      break;
    }

    case 'discardOracle': {
      const oracle = me.oracles.find((o) => o.revealed && o.cards[0] === action.card)!;
      oracle.cards.shift();
      oracle.revealed = false; // the card under it stays face-down until the next reveal
      s.players[s.cards[action.card].owner].godsDiscard.push(action.card); // its owner's discard (Nut)
      s.oracleStep!.discardUsed = true;
      note(s, `P${p} discards ${defOf(s, action.card).name} from an oracle`, action.card);
      break;
    }

    case 'confirmDistribution':
      confirmDistribution(s, p);
      if (p === s.active) startOracleStep(s, other(p));
      else startNextPhase(s);
      break;

    case 'meditate':
    case 'equip':
    case 'assign': {
      const target = action.type === 'equip' ? action.target : undefined;
      if (startMove(s, p, action.type, action.card, target) === 'done') afterAlternatingAction(s);
      break;
    }

    case 'pass':
      // Fast assign: each player passes once; when both have, the fighters are revealed.
      if (s.phase === 'assignment' && s.fastAssign) {
        s.assignDone = [...(s.assignDone ?? []), p];
        if (s.assignDone.length >= 2) endAlternatingPhase(s);
        break;
      }
      s.passes += 1;
      if (s.passes >= CONFIG.passesToEndPhase) endAlternatingPhase(s);
      else s.priority = other(s.priority);
      break;

    case 'useAbility':
      if (startAbility(s, p, action.card, action.ability) === 'done') afterAlternatingAction(s);
      break;

    case 'playCard':
      if (startPlayCard(s, p, action.card) === 'done') afterAlternatingAction(s);
      break;

    case 'choose':
    case 'chooseOption': {
      const { then, source } = s.resolving!;
      const result = action.type === 'choose' ? answerChoice(s, action.cards) : answerOption(s, action.option);
      // The hand-limit discard has no alternating move behind it.
      if (result === 'done') afterResolved(s, then, source);
      break;
    }

    case 'cancel':
      cancelAbility(s);
      break;
  }
  if (!s.resolving && s.borrowed.length) returnAfterMove(s);
  return s;
}

// ---------------------------------------------------------------------------
// Phase steps (all mutate the cloned state)
// ---------------------------------------------------------------------------

/** Continues the game after something that stopped for a choice has resolved. */
function afterResolved(s: GameState, then: 'alternate' | 'reveal' | 'battle' | 'handLimit', source: string) {
  if (then === 'alternate') afterAlternatingAction(s);
  else if (then === 'reveal') {
    discardEvent(s, source);
    continueReveal(s);
  } else if (then === 'handLimit') startNextPhase(s);
  else finishBattle(s);
}

/** Starts the next phase of this turn's order (or its first one), or the End of turn when none is left. */
function startNextPhase(s: GameState, fromStart = false) {
  const order = s.turnOrder ?? DEFAULT_TURN;
  const now = currentStep(s);
  const next = fromStart ? order[0] : order[order.indexOf(now) + 1];
  if (!next) return endTurn(s);
  s.turnStep = next;
  if (next === 'reorganization') return reorganize(s);
  if (next === 'oracle') return startOracleStep(s, s.active);
  if (next === 'assignment') s.assigned = [];
  startAlternatingPhase(s, next);
}

function resolveOffers(s: GameState) {
  const [o0, o1] = s.offers as [number, number];
  gainReserve(s, 1, o0);
  gainReserve(s, 0, o1);
  if (CONFIG.setup.offerPaidFromReserve) {
    s.players[0].reserve -= o0;
    s.players[1].reserve -= o1;
  }
  note(s, `Offers: P0 ${o0}, P1 ${o1}`);

  if (o0 !== o1) {
    s.chooser = o0 > o1 ? 0 : 1;
    s.phase = 'chooseFirst';
    return;
  }
  const start = (p: PlayerId) => {
    const d = s.defs[s.players[p].pantheonCard];
    return d.kind === 'pantheon' ? d.startingReserve : 0;
  };
  if (start(0) !== start(1)) {
    startGame(s, start(0) > start(1) ? 0 : 1);
  } else {
    const r = nextRandom(s.rng);
    s.rng = r.state;
    startGame(s, r.value < 0.5 ? 0 : 1);
  }
}

function startGame(s: GameState, first: PlayerId) {
  s.chooser = null;
  s.turn = 1;
  s.active = first;
  note(s, `P${first} plays first`);
  s.turnOrder = [...DEFAULT_TURN];
  startNextPhase(s, true);
}

/** Begins a player's oracle step: reveal every oracle, then wait for distribution. */
function startOracleStep(s: GameState, p: PlayerId) {
  notePhase(s, 'oracle');
  s.phase = 'oracle';
  const me = s.players[p];
  s.oracleStep = {
    player: p,
    movesLeft: movesWithStatics(s, p, movesForTurn(s.turn, p === s.active)),
    placed: me.oracles.map(() => 0),
    revealNext: 0,
    afterReveal: [],
  };
  continueReveal(s);
}

/**
 * Reveals the oracles left to right. An event resolves right away (or after
 * every oracle is revealed, if it says so), then goes to the gods discard.
 * Stops while an event waits for its owner's choice; afterResolved resumes it.
 */
function continueReveal(s: GameState) {
  const step = s.oracleStep!;
  const p = step.player;
  const me = s.players[p];
  while (step.revealNext < me.oracles.length) {
    const oracle = me.oracles[step.revealNext++];
    // An oracle whose top card is still waiting for POWER reveals nothing.
    if (oracle.cards.length === 0 || oracle.revealed) continue;
    oracle.revealed = true;
    const top = oracle.cards[0];
    const d = defOf(s, top);
    note(s, `P${p} reveals ${d.name}`, top);
    if (d.kind !== 'event') continue;
    if (eventCancelled(s, top)) {
      note(s, `${d.name} is discarded without effect`, top);
      discardEvent(s, top);
      continue;
    }
    if (abilityAt(s, top, 0)?.afterReveal) {
      step.afterReveal.push(top);
      continue;
    }
    if (startEvent(s, p, top) === 'waiting') return;
    discardEvent(s, top);
  }
  while (step.afterReveal.length > 0) {
    const ev = step.afterReveal.shift()!;
    if (startEvent(s, p, ev) === 'waiting') return;
    discardEvent(s, ev);
  }
}

/** A resolved event leaves its oracle for the gods discard; that oracle reveals nothing more this turn. */
function discardEvent(s: GameState, id: string) {
  const loc = locate(s, id);
  if (loc.zone !== 'oracle') return;
  const oracle = s.players[loc.owner].oracles[loc.oracle];
  oracle.cards.splice(oracle.cards.indexOf(id), 1);
  if (loc.top) oracle.revealed = false;
  s.players[s.cards[id].owner].godsDiscard.push(id); // back to its owner's discard (Nut)
}

/** Every revealed card with enough POWER enters the pantheon. */
function confirmDistribution(s: GameState, p: PlayerId) {
  const me = s.players[p];
  for (const oracle of me.oracles) {
    if (!oracle.revealed || oracle.cards.length === 0) continue;
    const id = oracle.cards[0];
    const c = s.cards[id];
    const d = defOf(s, id);
    if (d.kind !== 'character' && d.kind !== 'resource') continue;
    if (c.power < costOf(s, id)) continue; // waits face-up, keeping its POWER

    const index = me.oracles.indexOf(oracle);
    oracle.cards.shift();
    oracle.revealed = false;
    if (d.kind === 'resource') c.power = 0;
    else if (isForeign(s, id)) c.power = Math.max(0, c.power - CONFIG.foreignPenalty);
    me.pantheon.push(id);
    note(s, `P${p}: ${d.name} enters the pantheon`, id);
    enteredFromOracle(s, id, p, { owner: p, index });
  }
  s.oracleStep = null;
}

function startAlternatingPhase(s: GameState, phase: 'influence' | 'assignment' | 'confrontation') {
  notePhase(s, phase);
  s.phase = phase;
  if (phase === 'influence') {
    s.rules = s.rules.filter((r) => !(r.until === 'untilYourNextInfluence' && r.turn < s.turn));
    s.modifiers = s.modifiers.filter((m) => m.nextInfluence === undefined || m.nextInfluence >= s.turn); // Loka
  }
  s.priority = s.active;
  s.passes = 0;
}

function afterAlternatingAction(s: GameState) {
  s.passes = 0;
  // Fast assign: nobody takes turns.
  if (s.phase === 'assignment' && s.fastAssign) return;
  // Voyage of Brendan: a few actions in a row.
  const extra = s.extraActions;
  if (extra && extra.player === s.priority && extra.left > 0) {
    extra.left -= 1;
    return;
  }
  s.extraActions = null;
  s.priority = other(s.priority);
}

function endAlternatingPhase(s: GameState) {
  switch (s.phase) {
    case 'influence':
      // Denial of Will: tired at the end of influence.
      for (const r of rulesOf(s, 'tireAtEndOfInfluence')) if (r.rule.card && s.cards[r.rule.card]) s.cards[r.rule.card].tired = true;
      s.rules = s.rules.filter((r) => r.rule.kind !== 'tireAtEndOfInfluence');
      startNextPhase(s);
      break;
    case 'assignment':
      if (s.fastAssign) s.assignDone = [];
      moveToBattlefield(s);
      startNextPhase(s);
      break;
    case 'confrontation':
      resolveBattle(s);
      break;
  }
}

function moveToBattlefield(s: GameState) {
  for (const id of s.assigned) {
    const c = s.cards[id];
    const holder = controllerOf(s, id);
    const owner = s.players[holder];
    if (c.tired || c.power <= 0 || !owner.pantheon.includes(id)) continue;
    if (!freeAssign(s, id, holder)) {
      const cost = s.assignCosts?.[id] ?? CONFIG.assignmentCost;
      if (c.power < cost) continue;
      c.power -= cost;
    }
    owner.pantheon = owner.pantheon.filter((x) => x !== id);
    owner.battlefield.push(id);
    if (!s.fought.includes(id)) s.fought.push(id);
    // The Rise of Amun: +STRENGTH, destroyed after the battle.
    for (const r of rulesOf(s, 'assignedBonus')) {
      if (r.owner !== holder) continue;
      s.modifiers.push({ card: id, attack: r.rule.attack });
      if (r.rule.destroyAfterBattle) s.afterBattleDestroy.push(id);
    }
  }
  s.assigned = [];
}

/** Alhazred's Lamp, Plutonian Drug: some characters pay nothing to be assigned. */
function freeAssign(s: GameState, id: string, holder: PlayerId): boolean {
  return rulesOf(s, 'freeAssign').some((r) => {
    if (r.owner !== holder) return false;
    if (r.rule.card) return r.rule.card === id;
    return !r.rule.filter || !r.rule.filter.traits || r.rule.filter.traits.some((t) => hasTrait(s, id, t));
  });
}

function resolveBattle(s: GameState) {
  // Puk: anything taken "until your next move" goes back before the battle resolves.
  for (const b of [...s.borrowed]) if (b.until === 'nextMove') returnBorrowed(s, b.card);
  const attack: [number, number] = [armyAttack(s, 0), armyAttack(s, 1)];
  // Apkallu, Tristan, Scroll of the Titans: the margin of victory goes up or down. It stops at 0, which is a tie
  // (the winner never flips; the user, 2026-12-10).
  const delta = rulesOf(s, 'marginDelta').reduce((sum, r) => sum + r.rule.amount, 0);
  const margin = attack[0] === attack[1] ? 0 : Math.max(0, Math.abs(attack[0] - attack[1]) + delta);
  const winner: PlayerId | null = margin === 0 ? null : attack[0] > attack[1] ? 0 : 1;
  s.lastBattle = { turn: s.turn, attack, winner, margin };
  note(s, `Battle ${attack[0]}–${attack[1]}` + (winner === null ? ', tie' : `, P${winner} wins by ${margin}`));

  if (winner !== null) {
    // Rudra's Attack, Fomorian Tyranny: whoever wins draws, gains, and takes reserve from the loser.
    for (const r of rulesOf(s, 'winnerGets')) {
      const { draw = 0, gain = 0, loserLoses = 0 } = r.rule;
      const w = s.players[winner];
      if (draw) w.hand.push(...w.designDeck.splice(0, draw));
      if (gain) gainReserve(s, winner, gain);
      if (loserLoses) s.players[other(winner)].reserve = Math.max(0, s.players[other(winner)].reserve - loserLoses);
      note(s, `P${winner} wins the confrontation` + (draw ? `, draws ${draw}` : '') + (gain ? `, gains ${gain} POWER` : '') + (loserLoses ? `; P${other(winner)} loses ${loserLoses} POWER` : ''));
    }
    // Brigid: the winner gains half the margin.
    for (const r of rulesOf(s, 'winHalfMargin')) {
      if (r.owner !== winner) continue;
      gainReserve(s, winner, Math.floor(margin / 2));
      note(s, `P${winner} gains ${Math.floor(margin / 2)} POWER`);
    }
    // Voodoo counters on the winner's characters are destroyed.
    const pl = s.players[winner];
    for (const id of [...pl.pantheon, ...pl.battlefield])
      for (const a of [...s.cards[id].attachments]) if (s.defs[s.cards[a].defId].name === VOODOO) destroy(s, a);
    // Gros-Bon-Ange: the winner gets more distribution moves for good.
    for (const r of rulesOf(s, 'winnerGainsMoves')) {
      const extra = (s.extraMoves ??= [0, 0]);
      extra[winner] += r.rule.amount;
      note(s, `P${winner}'s transfers increase by ${r.rule.amount}`);
    }
    s.rules = s.rules.filter((r) => r.rule.kind !== 'winnerGainsMoves');
    const mode = s.battleMode;
    if (!mode) {
      const loser = s.players[other(winner)];
      loser.reserve = Math.max(0, loser.reserve - margin);
    } else if (mode.mode === 'winnerGainsMargin') {
      gainReserve(s, winner, margin);
      note(s, `P${winner} gains ${margin} POWER`);
    } else if (mode.mode === 'destroyUpToMargin') {
      // The winner destroys a loser's character in play with MAX POWER ≤ the margin.
      const effect = {
        type: 'destroy' as const,
        target: {
          choose: { who: 'enemy' as const, zones: ['pantheon' as const, 'battlefield' as const], maxMaxPower: margin },
          prompt: `Destroy an enemy character with MAX POWER ≤ ${margin}`,
        },
      };
      if (startBattleStep(s, winner, mode.card, [effect]) === 'waiting') return;
    } else if (mode.mode !== 'normal') {
      const effects = battleModeEffects(mode.mode, margin);
      if (startBattleStep(s, winner, mode.card, effects) === 'waiting') return;
    } else {
      const loser = s.players[other(winner)];
      loser.reserve = Math.max(0, loser.reserve - margin);
    }
  }
  finishBattle(s);
}

/** What the battle winner does under the other BATTLE actions (The Black Ant, Judgment of Osiris, Nyar, Apsu). */
function battleModeEffects(mode: Exclude<BattleMode, 'normal' | 'destroyUpToMargin' | 'winnerGainsMargin'>, margin: number): Effect[] {
  switch (mode) {
    case 'stealResource':
      return [
        {
          type: 'takeControl',
          until: 'permanent',
          target: { choose: { who: 'enemy', kinds: ['resource'], zones: ['pantheon'], maxCost: margin }, prompt: `Take a resource with cost ≤ ${margin}` },
        },
      ];
    case 'controlEnemy': {
      const half = Math.floor(margin / 2);
      return [
        {
          type: 'takeControl',
          until: 'permanent',
          target: { choose: { who: 'enemy', zones: ['pantheon', 'battlefield'], maxMaxPower: half }, prompt: `Take an enemy with MAX POWER ≤ ${half}` },
        },
      ];
    }
    case 'silencePantheon':
      return [{ type: 'silence', target: { ref: 'enemyPantheon' }, duration: 'permanent' }];
    case 'apsu':
      return [
        {
          type: 'choice',
          prompt: 'Abode of Apsu',
          labels: ['Move a God from your discard to your pantheon', 'Gain 4 POWER'],
          branches: [
            [{ type: 'moveToPantheon', target: { choose: { who: 'you', zones: ['discard'], god: true }, prompt: 'Choose a God in your discard' } }],
            [{ type: 'gainReserve', player: 'you', amount: 4 }],
          ],
        },
      ];
  }
}

/** After the resolution: cards marked to die after the battle are destroyed, then the winner check and reorganization. */
function finishBattle(s: GameState) {
  // Papa Legba's House: characters taken for the confrontation go back.
  for (const b of [...s.borrowed]) if (b.until === 'confrontation') returnBorrowed(s, b.card);
  for (const id of s.afterBattleDestroy) destroy(s, id);
  s.afterBattleDestroy = [];
  const empty = s.players.map((pl) => pl.reserve <= 0);
  if (empty[0] || empty[1]) {
    s.winner = empty[0] && empty[1] ? 'draw' : empty[0] ? 1 : 0;
    s.phase = 'gameOver';
    return;
  }
  startNextPhase(s);
}

/** Fighters go home and ready, POWER drops to MAX, empty oracles go, each player draws, then the hand limit. */
function reorganize(s: GameState) {
  s.reorganizations = (s.reorganizations ?? 0) + 1;
  for (const b of [...s.borrowed]) returnBorrowed(s, b.card);
  const stay = s.stayOnBattlefield ?? [];
  // Call of the Zombie: blocked until a later turn's Reorganization; this turn's ones ready now.
  const until = s.cantReadyUntil ?? {};
  const noReady = [...(s.noReady ?? []), ...Object.keys(until).filter((id) => until[id] > s.turn)];
  s.cantReadyUntil = Object.fromEntries(Object.entries(until).filter(([, t]) => t > s.turn));
  for (const pl of s.players) {
    // Esharra, Sharur: some fighters stay on the battlefield until the next confrontation.
    const back = pl.battlefield.filter((id) => !stay.includes(id));
    pl.pantheon.push(...back);
    // Tower of Babel: destroyed when it returns to the pantheon.
    for (const id of back) if ((s.destroyIfReturns ?? []).includes(id)) destroy(s, id);
    pl.battlefield = pl.battlefield.filter((id) => stay.includes(id));
    for (const id of [...pl.pantheon, ...pl.battlefield]) {
      const c = s.cards[id];
      if (!noReady.includes(id)) c.tired = false; // Knight of Cornwall, Shaman's Visions
      for (const a of c.attachments) if (!noReady.includes(a)) s.cards[a].tired = false;
      if (characterDef(s, id)) c.power = Math.min(c.power, maxPowerOf(s, id));
    }
    // NEWS cards ready too (World Destruction can tire them).
    for (const id of pl.oracles.flatMap((o) => o.news ?? [])) if (s.cards[id] && !noReady.includes(id)) s.cards[id].tired = false;
    // Empty oracles disappear; NEWS cards on them go to their owner's design discard.
    for (const o of pl.oracles)
      if (o.cards.length === 0) for (const n of o.news ?? []) s.players[s.cards[n].owner].designDiscard.push(n);
    pl.oracles = pl.oracles.filter((o) => o.cards.length > 0);
    const drawn = pl.designDeck.splice(0, CONFIG.drawPerTurn);
    pl.hand.push(...drawn);
  }
  s.stayOnBattlefield = [];
  s.noReady = [];
  s.phase = 'confrontation';

  // Hand limit: players over it discard down to it (they choose).
  if (s.players.some((pl, p) => pl.hand.length > handLimitOf(s, p as PlayerId))) {
    s.resolving = {
      controller: s.active,
      source: s.players[s.active].pantheonId,
      ability: -1,
      steps: [{ kind: 'effect', effect: { type: 'discardChosen', player: 'each', amount: { overHandLimit: true } } }],
      choosingCosts: false,
      vars: {},
      nums: {},
      then: 'handLimit',
    };
    if (advance(s) === 'waiting') return;
  }
  startNextPhase(s);
}

/** The End of turn (always last, not a phase): effects end, uses reset, GOD OF GODS is checked and the active player swaps. */
function endTurn(s: GameState) {
  // After POWER is trimmed to MAX: "until end of turn" effects end and uses reset.
  endOfTurnCleanup(s);
  reserveEachTurn(s);

  // GOD OF GODS
  const [r0, r1] = [s.players[0].reserve, s.players[1].reserve];
  const goal = winPower(s);
  if ((r0 >= goal || r1 >= goal) && r0 !== r1) {
    s.winner = r0 > r1 ? 0 : 1;
    s.phase = 'gameOver';
    note(s, `P${s.winner} becomes GOD OF GODS`);
    return;
  }

  s.active = other(s.active);
  s.turn += 1;
  s.turnOrder = [...(s.nextTurnOrder ?? DEFAULT_TURN)];
  s.nextTurnOrder = undefined;
  revealAllOracles(s);
  startNextPhase(s, true);
}

/** Hiranyakashipu, Yakshas: every oracle is revealed at the start of the turn. */
function revealAllOracles(s: GameState) {
  const rules = rulesOf(s, 'revealAllNextTurn');
  if (rules.length === 0) return;
  const discardEvents = rules.some((r) => r.rule.discardEvents);
  s.rules = s.rules.filter((r) => r.rule.kind !== 'revealAllNextTurn');
  for (const pl of s.players)
    for (const o of pl.oracles) {
      if (o.revealed || o.cards.length === 0) continue;
      const top = o.cards[0];
      if (defOf(s, top).kind !== 'event') {
        o.revealed = true;
        continue;
      }
      if (discardEvents) {
        note(s, `${defOf(s, top).name} is discarded without effect`, top);
        o.cards.shift();
        s.players[s.cards[top].owner].godsDiscard.push(top);
      }
      // Without Hiranyakashipu, events stay face down and resolve when their owner reveals them.
    }
  note(s, 'Every oracle is revealed');
}
