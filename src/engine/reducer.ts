import { CONFIG, movesForTurn } from '../config';
import { nextRandom } from './rng';
import {
  actingPlayers,
  armyAttack,
  card,
  characterDef,
  defOf,
  hasTrait,
  isForeign,
  maxPowerOf,
  other,
} from './selectors';
import { abilityProblem, answerChoice, answerOption, cancelAbility, endOfTurnCleanup, startAbility } from './effects/engine';
import type { Action, GameState, PlayerId } from './types';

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

    case 'meditate': {
      if (state.phase !== 'influence') return 'Only during influence';
      if (!me.pantheon.includes(action.card)) return 'Card is not in your pantheon';
      if (!characterDef(state, action.card)) return 'Only characters can meditate';
      if (card(state, action.card).tired) return 'Card is tired';
      return null;
    }

    case 'equip': {
      if (state.phase !== 'influence') return 'Only during influence';
      if (!me.hand.includes(action.card)) return 'Card is not in your hand';
      const eq = defOf(state, action.card);
      if (eq.kind !== 'equipment') return 'Not equipment';
      if (!me.pantheon.includes(action.target) || !characterDef(state, action.target))
        return 'Target must be one of your characters in the pantheon';
      const target = card(state, action.target);
      if (eq.summon && !hasTrait(state, action.target, 'SUMMONER')) return 'Only SUMMONERs carry summons';
      if (eq.godsOnly && !hasTrait(state, action.target, 'GOD')) return 'Gods only';
      if (eq.slot !== 'other') {
        const taken = target.attachments.some((a) => {
          const d = defOf(state, a);
          return d.kind === 'equipment' && d.slot === eq.slot;
        });
        if (taken) return `Already carries a ${eq.slot}`;
      }
      if (target.power < eq.cost) return 'Not enough POWER on the character';
      return null;
    }

    case 'assign': {
      if (state.phase !== 'assignment') return 'Only during assignment';
      if (!me.pantheon.includes(action.card) || !characterDef(state, action.card))
        return 'Must be one of your characters in the pantheon';
      if (state.assigned.includes(action.card)) return 'Already assigned';
      const c = card(state, action.card);
      if (c.tired) return 'Tired characters cannot be assigned';
      if (c.power <= 0) return 'Characters need POWER to fight';
      return null;
    }

    case 'pass':
      return ['influence', 'assignment', 'confrontation'].includes(state.phase)
        ? null
        : 'Cannot pass now';

    case 'useAbility':
      return abilityProblem(state, action.player, action.card, action.ability);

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
    for (const c of state.pending.options ?? []) candidates.push({ type: 'choose', player, cards: [c] });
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
      candidates.push({ type: 'resetDistribution', player }, { type: 'confirmDistribution', player });
      break;
    case 'influence':
      for (const id of me.pantheon) candidates.push({ type: 'meditate', player, card: id });
      for (const h of me.hand)
        for (const t of me.pantheon) candidates.push({ type: 'equip', player, card: h, target: t });
      candidates.push(...abilityActions(state, player));
      candidates.push({ type: 'pass', player });
      break;
    case 'assignment':
      for (const id of me.pantheon) candidates.push({ type: 'assign', player, card: id });
      candidates.push({ type: 'pass', player });
      break;
    case 'confrontation':
      candidates.push(...abilityActions(state, player));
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
  const out: Action[] = [];
  for (const card of sources) {
    const effects = state.defs[state.cards[card].defId].effects ?? [];
    effects.forEach((e, ability) => e && out.push({ type: 'useAbility', player, card, ability }));
  }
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

    case 'confirmDistribution':
      confirmDistribution(s, p);
      if (p === s.active) startOracleStep(s, other(p));
      else startAlternatingPhase(s, 'influence');
      break;

    case 'meditate': {
      const c = s.cards[action.card];
      c.tired = true;
      c.power += CONFIG.meditatePower;
      s.log.push(`P${p} meditates with ${defOf(s, c.id).name}`);
      afterAlternatingAction(s);
      break;
    }

    case 'equip': {
      const eq = defOf(s, action.card);
      const target = s.cards[action.target];
      if (eq.kind === 'equipment') target.power -= eq.cost;
      me.hand = me.hand.filter((id) => id !== action.card);
      target.attachments.push(action.card);
      s.log.push(`P${p} equips ${eq.name} on ${defOf(s, target.id).name}`);
      afterAlternatingAction(s);
      break;
    }

    case 'assign':
      s.assigned.push(action.card);
      afterAlternatingAction(s);
      break;

    case 'pass':
      s.passes += 1;
      if (s.passes >= CONFIG.passesToEndPhase) endAlternatingPhase(s);
      else s.priority = other(s.priority);
      break;

    case 'useAbility':
      if (startAbility(s, p, action.card, action.ability) === 'done') afterAlternatingAction(s);
      break;

    case 'choose':
      if (answerChoice(s, action.cards) === 'done') afterAlternatingAction(s);
      break;

    case 'chooseOption':
      if (answerOption(s, action.option) === 'done') afterAlternatingAction(s);
      break;

    case 'cancel':
      cancelAbility(s);
      break;
  }
  return s;
}

// ---------------------------------------------------------------------------
// Phase steps (all mutate the cloned state)
// ---------------------------------------------------------------------------

function resolveOffers(s: GameState) {
  const [o0, o1] = s.offers as [number, number];
  s.players[1].reserve += o0;
  s.players[0].reserve += o1;
  if (CONFIG.setup.offerPaidFromReserve) {
    s.players[0].reserve -= o0;
    s.players[1].reserve -= o1;
  }
  s.log.push(`Offers: P0 ${o0}, P1 ${o1}`);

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
  s.log.push(`P${first} plays first`);
  startOracleStep(s, first);
}

/** Begins a player's oracle step: reveal every oracle, then wait for distribution. */
function startOracleStep(s: GameState, p: PlayerId) {
  s.phase = 'oracle';
  const me = s.players[p];
  s.oracleStep = {
    player: p,
    movesLeft: movesForTurn(s.turn, p === s.active),
    placed: me.oracles.map(() => 0),
  };

  for (const oracle of me.oracles) {
    // An oracle whose top card is still waiting for POWER reveals nothing.
    if (oracle.cards.length === 0 || oracle.revealed) continue;
    oracle.revealed = true;
    const top = oracle.cards[0];
    const d = defOf(s, top);
    s.log.push(`P${p} reveals ${d.name}`);
    if (d.kind === 'event') {
      // Event effects come with the ability system; for now it just resolves.
      s.log.push(`${d.name} resolves`);
      oracle.cards.shift();
      oracle.revealed = false;
      me.godsDiscard.push(top);
    }
  }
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
    if (c.power < d.cost) continue; // waits face-up, keeping its POWER

    oracle.cards.shift();
    oracle.revealed = false;
    if (d.kind === 'resource') c.power = 0;
    else if (isForeign(s, id)) c.power = Math.max(0, c.power - CONFIG.foreignPenalty);
    me.pantheon.push(id);
    s.log.push(`P${p}: ${d.name} enters the pantheon`);
  }
  s.oracleStep = null;
}

function startAlternatingPhase(s: GameState, phase: 'influence' | 'assignment' | 'confrontation') {
  s.phase = phase;
  s.priority = s.active;
  s.passes = 0;
}

function afterAlternatingAction(s: GameState) {
  s.passes = 0;
  s.priority = other(s.priority);
}

function endAlternatingPhase(s: GameState) {
  switch (s.phase) {
    case 'influence':
      s.assigned = [];
      startAlternatingPhase(s, 'assignment');
      break;
    case 'assignment':
      moveToBattlefield(s);
      startAlternatingPhase(s, 'confrontation');
      break;
    case 'confrontation':
      resolveBattle(s);
      if (s.winner === null) reorganize(s);
      break;
  }
}

function moveToBattlefield(s: GameState) {
  for (const id of s.assigned) {
    const c = s.cards[id];
    const owner = s.players[c.owner];
    if (c.tired || c.power <= 0 || !owner.pantheon.includes(id)) continue;
    c.power -= CONFIG.assignmentCost;
    owner.pantheon = owner.pantheon.filter((x) => x !== id);
    owner.battlefield.push(id);
  }
  s.assigned = [];
}

function resolveBattle(s: GameState) {
  const attack: [number, number] = [armyAttack(s, 0), armyAttack(s, 1)];
  const margin = Math.abs(attack[0] - attack[1]);
  const winner: PlayerId | null = attack[0] === attack[1] ? null : attack[0] > attack[1] ? 0 : 1;
  if (winner !== null) {
    const loser = s.players[other(winner)];
    loser.reserve = Math.max(0, loser.reserve - margin);
  }
  s.lastBattle = { turn: s.turn, attack, winner, margin };
  s.log.push(`Battle ${attack[0]}–${attack[1]}` + (winner === null ? ', tie' : `, P${winner} wins by ${margin}`));

  const empty = s.players.map((pl) => pl.reserve <= 0);
  if (empty[0] || empty[1]) {
    s.winner = empty[0] && empty[1] ? 'draw' : empty[0] ? 1 : 0;
    s.phase = 'gameOver';
  }
}

function reorganize(s: GameState) {
  for (const pl of s.players) {
    pl.pantheon.push(...pl.battlefield);
    pl.battlefield = [];
    for (const id of pl.pantheon) {
      const c = s.cards[id];
      c.tired = false;
      if (characterDef(s, id)) c.power = Math.min(c.power, maxPowerOf(s, id));
    }
    pl.oracles = pl.oracles.filter((o) => o.cards.length > 0);
    const drawn = pl.designDeck.splice(0, CONFIG.drawPerTurn);
    pl.hand.push(...drawn);
  }

  // After POWER is trimmed to MAX: "until end of turn" effects end and uses reset.
  endOfTurnCleanup(s);

  // GOD OF GODS
  const [r0, r1] = [s.players[0].reserve, s.players[1].reserve];
  if ((r0 >= CONFIG.winPower || r1 >= CONFIG.winPower) && r0 !== r1) {
    s.winner = r0 > r1 ? 0 : 1;
    s.phase = 'gameOver';
    s.log.push(`P${s.winner} becomes GOD OF GODS`);
    return;
  }

  s.active = other(s.active);
  s.turn += 1;
  startOracleStep(s, s.active);
}
