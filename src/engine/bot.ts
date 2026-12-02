import { nextRandom } from './rng';
import { legalActions } from './reducer';
import { card, costOf, defOf } from './selectors';
import type { Action, GameState, PlayerId } from './types';

/**
 * A simple bot: plays legal moves with light heuristics. Used for
 * bot-vs-bot simulations and as a first opponent. Its randomness comes
 * from its own seeded RNG state, so games are reproducible.
 */
export function chooseBotAction(state: GameState, player: PlayerId, rng: number): { action: Action; rng: number } {
  const actions = legalActions(state, player);
  if (actions.length === 0) throw new Error(`Bot P${player} has no legal action`);
  let r = rng;
  const roll = () => {
    const n = nextRandom(r);
    r = n.state;
    return n.value;
  };
  const pick = <T>(list: T[]): T => list[Math.floor(roll() * list.length)];
  const of = <K extends Action['type']>(type: K) => actions.filter((a): a is Extract<Action, { type: K }> => a.type === type);
  const done = (action: Action) => ({ action, rng: r });

  // Answer choices: pick something valid (never cancel).
  if (state.pending) {
    const answers = actions.filter((a) => a.type !== 'cancel');
    return done(pick(answers.length ? answers : actions));
  }

  switch (state.phase) {
    case 'offer':
    case 'chooseFirst':
      return done(pick(actions));

    case 'oracle': {
      // Keep a safety margin in the reserve; push POWER on the card closest to entering.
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
