import { CONFIG } from '../config';
import { nextRandom } from './rng';
import { applyAction, legalActions } from './reducer';
import { attackOf, card, characterDef, controllerOf, costOf, defOf, fighterAttack, maxPowerOf } from './selectors';
import type { Action, GameState, PlayerId } from './types';

type BotChoice = { action: Action; rng: number };

/** A tiny seeded random source for a bot decision. */
function roller(rng: number) {
  let r = rng;
  const roll = () => {
    const n = nextRandom(r);
    r = n.state;
    return n.value;
  };
  return { roll, state: () => r };
}

const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// Scoring a position
// ---------------------------------------------------------------------------

/** POWER a character would bring to battle if it moved there now (assigned, not yet moved). */
function assignedAttack(state: GameState, id: string): number {
  const c = card(state, id);
  if (c.tired || c.power - CONFIG.assignmentCost <= 0) return 0;
  return attackOf(state, id);
}

/** The army STRENGTH a player would have if the battle happened now, counting assigned characters. */
export function projectedArmy(state: GameState, player: PlayerId, viewer: PlayerId = player): number {
  const pl = state.players[player];
  let total = pl.battlefield.reduce((sum, id) => sum + fighterAttack(state, id), 0);
  // Fast assign: the other player's picks are hidden until both have passed.
  if (state.fastAssign && state.phase === 'assignment' && viewer !== player) return total;
  for (const id of state.assigned) if (controllerOf(state, id) === player && !pl.battlefield.includes(id)) total += assignedAttack(state, id);
  return total;
}

/** What one side has, in reserve-POWER units. Only uses what both players can see. */
function sideValue(state: GameState, player: PlayerId): number {
  const W = CONFIG.bot;
  const pl = state.players[player];
  const battleOver = state.phase !== 'influence' && state.phase !== 'assignment' && state.phase !== 'confrontation';
  let v = pl.reserve;
  for (const id of [...pl.pantheon, ...pl.battlefield]) {
    const d = defOf(state, id);
    if (d.kind === 'resource') {
      v += W.resource;
      continue;
    }
    if (!characterDef(state, id)) continue;
    const c = card(state, id);
    const max = maxPowerOf(state, id);
    const kept = Math.min(c.power, max);
    v += kept * W.power + Math.max(0, c.power - max) * W.extraPower;
    // A character with no POWER can't fight; a tired one can't be assigned this turn.
    const tired = c.tired && !battleOver && !pl.battlefield.includes(id);
    v += attackOf(state, id) * (tired || c.power <= 0 ? W.tiredAttack : W.attack);
  }
  v += pl.hand.length * W.handCard;
  for (const o of pl.oracles) if (o.revealed && o.cards.length) v += card(state, o.cards[0]).power * W.oraclePower;
  return v;
}

/** How good a position is for `me` (higher is better). */
export function evaluate(state: GameState, me: PlayerId): number {
  if (state.phase === 'gameOver') {
    if (state.winner === me) return 1e4;
    if (state.winner === 'draw') return 0;
    return -1e4;
  }
  const you = other(me);
  let score = sideValue(state, me) - sideValue(state, you);
  if (state.phase === 'assignment' || state.phase === 'confrontation') {
    // The battle is coming: count the margin it would take from the loser's reserve.
    const margin = projectedArmy(state, me) - projectedArmy(state, you, me);
    const loser = margin > 0 ? you : me;
    const loss = Math.min(Math.abs(margin), state.players[loser].reserve);
    const lethal = loss > 0 && loss >= state.players[loser].reserve;
    const value = (lethal ? 1e3 : loss) * CONFIG.bot.battleShare;
    score += margin > 0 ? value : -value;
  }
  return score;
}

// ---------------------------------------------------------------------------
// Trying moves
// ---------------------------------------------------------------------------

/** Applies a move and answers the choices it asks of `me` as well as possible. Null if the move fails. */
function tryMove(state: GameState, action: Action, me: PlayerId, depth: number): GameState | null {
  let s: GameState;
  try {
    s = applyAction(state, action);
  } catch {
    return null;
  }
  if (depth > 0 && s.pending?.player === me) {
    const best = bestAnswer(s, me, depth - 1);
    return best ? best.state : s;
  }
  return s;
}

/** Best answer to the choice `me` is facing, by trying each one. */
function bestAnswer(state: GameState, me: PlayerId, depth: number): { action: Action; state: GameState; score: number } | null {
  let best: { action: Action; state: GameState; score: number } | null = null;
  for (const a of legalActions(state, me)) {
    const s = tryMove(state, a, me, depth);
    if (!s) continue;
    const score = evaluate(s, me);
    if (!best || score > best.score) best = { action: a, state: s, score };
  }
  return best;
}

/** Scores every move and returns the best, preferring to pass unless a move clearly helps. */
function bestMove(state: GameState, me: PlayerId, actions: Action[], roll: () => number): Action {
  const W = CONFIG.bot;
  const pass = actions.find((a) => a.type === 'pass');
  let bestAction = pass ?? actions[0];
  let bestScore = -Infinity;
  if (pass) {
    const s = tryMove(state, pass, me, W.lookaheadDepth);
    bestScore = (s ? evaluate(s, me) : evaluate(state, me)) + W.minGain;
  }
  for (const a of actions) {
    if (a === pass || a.type === 'cancel') continue;
    const s = tryMove(state, a, me, W.lookaheadDepth);
    if (!s) continue;
    const score = evaluate(s, me) + roll() * W.noise;
    if (score > bestScore) {
      bestScore = score;
      bestAction = a;
    }
  }
  return bestAction;
}

// ---------------------------------------------------------------------------
// Distribution
// ---------------------------------------------------------------------------

/** How much a waiting oracle card is worth finishing (stronger characters first). */
function oracleWorth(state: GameState, id: string): number {
  const d = defOf(state, id);
  if (d.kind === 'resource') return CONFIG.bot.resource;
  const ch = characterDef(state, id);
  return ch ? ch.attack * CONFIG.bot.attack + ch.maxPower * CONFIG.bot.power : 0;
}

/** STRENGTH a player's characters in play could bring to the next battle. */
function threat(state: GameState, player: PlayerId): number {
  const pl = state.players[player];
  return [...pl.pantheon, ...pl.battlefield].reduce(
    (sum, id) => (characterDef(state, id) && card(state, id).power > CONFIG.assignmentCost ? sum + attackOf(state, id) : sum),
    0,
  );
}

/** Puts POWER on the oracle card that is cheapest to finish this turn, keeping a safe reserve. */
function distribution(state: GameState, me: PlayerId, actions: Action[]): Action {
  const W = CONFIG.bot;
  const pl = state.players[me];
  const confirm = actions.find((a) => a.type === 'confirmDistribution') ?? actions[0];
  const movesLeft = state.oracleStep?.movesLeft ?? 0;
  // Keep enough reserve to survive the battle the opponent's board threatens.
  const floor = W.reserveFloor + Math.max(0, threat(state, other(me)) - threat(state, me));
  const options = actions
    .filter((a): a is Extract<Action, { type: 'distribute' }> => a.type === 'distribute')
    .map((a) => {
      const id = pl.oracles[a.oracle].cards[0];
      const d = defOf(state, id);
      const cost = d.kind === 'character' || d.kind === 'resource' ? costOf(state, id) : 0;
      return { a, missing: cost - card(state, id).power, worth: oracleWorth(state, id) };
    })
    .filter((o) => o.missing > 0);
  // Finish what can be finished this turn, the most valuable per POWER first.
  const finishable = options.filter((o) => o.missing <= movesLeft && pl.reserve - o.missing >= floor);
  if (finishable.length > 0)
    return finishable.reduce((best, o) => (o.worth / o.missing > best.worth / best.missing ? o : best)).a;
  // Otherwise build toward the most valuable card, only with a comfortable reserve.
  if (options.length > 0 && pl.reserve > floor + W.partialFloor)
    return options.reduce((best, o) => (o.worth > best.worth ? o : best)).a;
  return confirm;
}

// ---------------------------------------------------------------------------
// The bot
// ---------------------------------------------------------------------------

/**
 * The bot: tries every legal move, answers the choices that move asks, and scores the
 * resulting position (see `evaluate`). It plays the best one, or passes. Its randomness
 * comes from its own seeded RNG state, so games are reproducible.
 */
export type Bot = (state: GameState, player: PlayerId, rng: number) => BotChoice;

export function chooseBotAction(state: GameState, player: PlayerId, rng: number): BotChoice {
  const actions = legalActions(state, player);
  if (actions.length === 0) throw new Error(`Bot P${player} has no legal action`);
  const { roll, state: rngState } = roller(rng);
  const done = (action: Action): BotChoice => ({ action, rng: rngState() });

  if (state.pending) {
    const answers = actions.filter((a) => a.type !== 'cancel');
    const best = bestAnswer(state, player, CONFIG.bot.lookaheadDepth);
    if (best && best.action.type !== 'cancel') return done(best.action);
    return done(answers[0] ?? actions[0]);
  }

  switch (state.phase) {
    case 'offer': {
      const offer = actions.find((a) => a.type === 'offer' && a.amount === CONFIG.bot.offer);
      return done(offer ?? actions[0]);
    }
    case 'chooseFirst':
      // Playing second gives more distribution moves on the first turn.
      return done(actions.find((a) => a.type === 'chooseFirst' && !a.goFirst) ?? actions[0]);
    case 'oracle':
      return done(distribution(state, player, actions));
    default:
      return done(bestMove(state, player, actions, roll));
  }
}

/**
 * The first, simple bot: random legal moves with light rules. Kept as an easy opponent
 * and to measure the main bot against.
 */
export function chooseEasyBotAction(state: GameState, player: PlayerId, rng: number): BotChoice {
  const actions = legalActions(state, player);
  if (actions.length === 0) throw new Error(`Bot P${player} has no legal action`);
  const { roll, state: rngState } = roller(rng);
  const pick = <T>(list: T[]): T => list[Math.floor(roll() * list.length)];
  const of = <K extends Action['type']>(type: K) => actions.filter((a): a is Extract<Action, { type: K }> => a.type === type);
  const done = (action: Action): BotChoice => ({ action, rng: rngState() });

  if (state.pending) {
    const answers = actions.filter((a) => a.type !== 'cancel');
    return done(pick(answers.length ? answers : actions));
  }
  switch (state.phase) {
    case 'oracle': {
      const distribute = of('distribute');
      if (distribute.length > 0 && state.players[player].reserve > 3) {
        const missing = (a: Extract<Action, { type: 'distribute' }>) => {
          const id = state.players[player].oracles[a.oracle].cards[0];
          const d = defOf(state, id);
          const cost = d.kind === 'character' || d.kind === 'resource' ? costOf(state, id) : 0;
          return cost - card(state, id).power;
        };
        const needed = distribute.filter((a) => missing(a) > 0);
        if (needed.length > 0) return done(needed.reduce((best, a) => (missing(a) < missing(best) ? a : best)));
      }
      return done(of('confirmDistribution')[0]);
    }
    case 'influence': {
      const useful = [...of('equip'), ...of('meditate'), ...of('useAbility'), ...of('useAbility'), ...of('playCard')];
      if (useful.length > 0 && roll() < 0.6) return done(pick(useful));
      return done(of('pass')[0]);
    }
    case 'assignment': {
      const assign = of('assign');
      if (assign.length > 0 && roll() < 0.7) return done(pick(assign));
      return done(of('pass')[0]);
    }
    default:
      return done(pick(actions));
  }
}
