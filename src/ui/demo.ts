import { actingPlayers, applyAction, createGame, type GameState } from '../engine';
import { chooseBotAction } from '../engine/bot';
import { TEST_CATALOG, testDeck } from '../engine/testCards';

/**
 * Temporary demo game for building the board: bots play until a mid-game
 * influence phase so every scene has cards in it. Replaced by real play later.
 */
export function createDemoGame(seed = 7): { state: GameState; botRng: number } {
  let state = createGame({ seed, catalog: TEST_CATALOG, decks: [testDeck('t-pan-norse'), testDeck('t-pan-greek')] });
  let botRng = seed;
  while (state.phase !== 'gameOver' && !(state.turn >= 3 && state.phase === 'influence')) {
    ({ state, botRng } = botStep(state, botRng));
  }
  return { state, botRng };
}

/** Lets the bot make the next move for whoever must act. */
export function botStep(state: GameState, botRng: number): { state: GameState; botRng: number } {
  const player = actingPlayers(state)[0];
  if (player === undefined) return { state, botRng };
  const choice = chooseBotAction(state, player, botRng);
  return { state: applyAction(state, choice.action), botRng: choice.rng };
}
