import { chooseBotAction, type Bot } from './bot';
import { applyAction } from './reducer';
import { actingPlayers } from './selectors';
import { createGame } from './setup';
import type { CardCatalog, Deck, GameState } from './types';

export interface SimulationResult {
  state: GameState;
  actions: number;
  finished: boolean;
}

/** Plays a full bot-vs-bot game. `onStep` runs after every action (for invariant checks). */
export function simulateGame(
  seed: number,
  catalog: CardCatalog,
  decks: [Deck, Deck],
  maxTurns = 200,
  onStep?: (s: GameState) => void,
  /** The bot playing each side (both use the main bot by default). */
  bots: [Bot, Bot] = [chooseBotAction, chooseBotAction],
  /** Game options (fast assign). */
  options: { fastAssign?: boolean } = {},
): SimulationResult {
  let state = createGame({ seed, catalog, decks, ...options });
  let botRng = seed ^ 0x5bd1e995;
  let actions = 0;
  while (state.phase !== 'gameOver' && state.turn <= maxTurns) {
    const player = actingPlayers(state)[0];
    const choice = bots[player](state, player, botRng);
    botRng = choice.rng;
    state = applyAction(state, choice.action);
    actions++;
    onStep?.(state);
  }
  return { state, actions, finished: state.phase === 'gameOver' };
}
