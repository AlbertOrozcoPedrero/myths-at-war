import { chooseBotAction } from './bot';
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
): SimulationResult {
  let state = createGame({ seed, catalog, decks });
  let botRng = seed ^ 0x5bd1e995;
  let actions = 0;
  while (state.phase !== 'gameOver' && state.turn <= maxTurns) {
    const player = actingPlayers(state)[0];
    const choice = chooseBotAction(state, player, botRng);
    botRng = choice.rng;
    state = applyAction(state, choice.action);
    actions++;
    onStep?.(state);
  }
  return { state, actions, finished: state.phase === 'gameOver' };
}
