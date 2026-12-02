import { create } from 'zustand';
import { CONFIG } from '../config';
import { actingPlayers, applyAction, createGame, EngineError, other, type Action, type GameState, type PlayerId } from '../engine';
import { chooseBotAction } from '../engine/bot';
import { TEST_CATALOG, testDeck } from '../engine/testCards';
import { homeScene, type SceneId } from '../ui/scenes';

/**
 * The app's single game store. The engine owns the rules; this store only
 * holds the current state, forwards moves to applyAction and runs the bot.
 * UI state (scene, selection, open views) lives here too, never in GameState.
 */
export interface GameStore {
  game: GameState;
  me: PlayerId;
  botRng: number;

  /** Scene on screen. */
  view: SceneId;
  /** Hand card picked to be played (e.g. equipment waiting for a target). */
  selectedHand: string | null;
  /** Card whose action menu is open. */
  menuCard: string | null;
  /** Card shown in the full card view. */
  inspecting: string | null;
  error: string | null;

  newGame: (seed?: number) => void;
  dispatch: (action: Action) => boolean;
  setView: (view: SceneId) => void;
  selectHand: (id: string | null) => void;
  openMenu: (id: string | null) => void;
  inspect: (id: string | null) => void;
  clearError: () => void;
}

let botTimer: ReturnType<typeof setTimeout> | null = null;
let errorTimer: ReturnType<typeof setTimeout> | null = null;

function freshGame(seed: number): GameState {
  return createGame({ seed, catalog: TEST_CATALOG, decks: [testDeck('t-pan-norse'), testDeck('t-pan-greek')] });
}

/** Whether moving from one state to another should bring the board back to the phase's scene. */
function phaseMoved(a: GameState, b: GameState) {
  return a.phase !== b.phase || a.turn !== b.turn || a.oracleStep?.player !== b.oracleStep?.player;
}

export const useGame = create<GameStore>()((set, get) => {
  /** Stores a new engine state, resets per-phase UI and lets the bot act if it's its turn. */
  const commit = (next: GameState, botRng = get().botRng) => {
    const prev = get().game;
    const reset = phaseMoved(prev, next);
    set({
      game: next,
      botRng,
      ...(reset ? { view: homeScene(next.phase), selectedHand: null, menuCard: null } : {}),
    });
    scheduleBot();
  };

  const scheduleBot = () => {
    if (botTimer) clearTimeout(botTimer);
    botTimer = null;
    const { game, me } = get();
    const bot = other(me);
    if (!actingPlayers(game).includes(bot)) return;
    botTimer = setTimeout(() => {
      botTimer = null;
      const { game: g, botRng } = get();
      if (!actingPlayers(g).includes(bot)) return;
      const choice = chooseBotAction(g, bot, botRng);
      commit(applyAction(g, choice.action), choice.rng);
    }, CONFIG.ui.botDelayMs);
  };

  const showError = (message: string) => {
    if (errorTimer) clearTimeout(errorTimer);
    set({ error: message });
    errorTimer = setTimeout(() => set({ error: null }), CONFIG.ui.toastMs);
  };

  const seed = Date.now() % 2147483647;
  const game = freshGame(seed);
  // The bot may need to act at once (its secret POWER offer).
  setTimeout(scheduleBot, 0);

  return {
    game,
    me: 0,
    botRng: seed ^ 0x5bd1e995,
    view: homeScene(game.phase),
    selectedHand: null,
    menuCard: null,
    inspecting: null,
    error: null,

    newGame: (s = Date.now() % 2147483647) => {
      if (botTimer) clearTimeout(botTimer);
      const g = freshGame(s);
      set({ game: g, botRng: s ^ 0x5bd1e995, view: homeScene(g.phase), selectedHand: null, menuCard: null, inspecting: null, error: null });
      scheduleBot();
    },

    dispatch: (action) => {
      try {
        const next = applyAction(get().game, action);
        set({ menuCard: null, selectedHand: null });
        commit(next);
        return true;
      } catch (e) {
        if (e instanceof EngineError) {
          showError(e.message);
          return false;
        }
        throw e;
      }
    },

    setView: (view) => set({ view }),
    selectHand: (id) => set({ selectedHand: id, menuCard: null }),
    openMenu: (id) => set({ menuCard: id }),
    inspect: (id) => set({ inspecting: id, menuCard: null }),
    clearError: () => set({ error: null }),
  };
});
