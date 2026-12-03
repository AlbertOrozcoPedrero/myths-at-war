import { create } from 'zustand';
import { CONFIG } from '../config';
import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck, type DeckList } from '../data/decks';
import { actingPlayers, applyAction, createGame, EngineError, other, validate, type Action, type GameState, type PlayerId } from '../engine';
import { chooseBotAction } from '../engine/bot';
import { choiceScenes } from '../ui/interactions';
import { homeScene, type SceneId } from '../ui/scenes';

export type Opponent = 'bot' | 'online';

export interface GameSetup {
  opponent: Opponent;
  myDeck: DeckList;
  opponentDeck: DeckList;
}

/**
 * The app's single game store. The engine owns the rules; this store only
 * holds the current state, forwards moves to applyAction and runs the bot.
 * UI state (scene, selection, open views) lives here too, never in GameState.
 */
export interface GameStore {
  game: GameState;
  setup: GameSetup;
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
  /** Cards picked so far for a choice of several cards (sent with Done). */
  picked: string[];
  error: string | null;

  startGame: (setup: GameSetup, seed?: number) => void;
  /**
   * Online play. The host starts the real game (it is player 0). The guest
   * (player 1) never applies moves itself: `send` passes them to the host,
   * and `receive` shows each state the host sends back.
   */
  startOnline: (setup: GameSetup, me: PlayerId, game?: GameState) => void;
  /** Where the guest's moves go (null when moves are applied here). */
  send: ((action: Action) => void) | null;
  setSend: (send: ((action: Action) => void) | null) => void;
  receive: (game: GameState) => void;
  /** The host applies a move from the guest. Returns an error message if it isn't legal. */
  applyRemote: (action: Action) => string | null;
  rematch: () => void;
  dispatch: (action: Action) => boolean;
  setView: (view: SceneId) => void;
  selectHand: (id: string | null) => void;
  openMenu: (id: string | null) => void;
  inspect: (id: string | null) => void;
  togglePick: (id: string) => void;
  clearError: () => void;
}

let botTimer: ReturnType<typeof setTimeout> | null = null;
let errorTimer: ReturnType<typeof setTimeout> | null = null;

const randomSeed = () => Date.now() % 2147483647;

function buildGame(setup: GameSetup, seed: number): GameState {
  return createGame({ seed, catalog: CATALOG, decks: [toDeck(setup.myDeck), toDeck(setup.opponentDeck)] });
}

/** Whether moving from one state to another should bring the board back to the phase's scene. */
function phaseMoved(a: GameState, b: GameState) {
  return a.phase !== b.phase || a.turn !== b.turn || a.oracleStep?.player !== b.oracleStep?.player;
}

const DEFAULT_SETUP: GameSetup = { opponent: 'bot', myDeck: DEFAULT_DECKS[0], opponentDeck: DEFAULT_DECKS[1] };

export const useGame = create<GameStore>()((set, get) => {
  /** Stores a new engine state, resets per-phase UI and lets the bot act if it's its turn. */
  const commit = (next: GameState, botRng = get().botRng) => {
    const prev = get().game;
    const reset = phaseMoved(prev, next);
    // A new choice for you: travel to where the options are. When it ends, come back.
    const me = get().me;
    const asked = next.pending?.player === me && JSON.stringify(next.pending) !== JSON.stringify(prev.pending);
    const answered = prev.pending?.player === me && !next.pending;
    const travel = asked ? choiceScenes(next, me) : [];
    const view = travel.includes(get().view) ? get().view : travel[0];
    set({
      game: next,
      botRng,
      ...(JSON.stringify(next.pending) !== JSON.stringify(prev.pending) ? { picked: [] } : {}),
      ...(reset || answered ? { view: homeScene(next.phase), selectedHand: null, menuCard: null } : {}),
      ...(view ? { view, selectedHand: null, menuCard: null } : {}),
    });
    scheduleBot();
  };

  const scheduleBot = () => {
    if (botTimer) clearTimeout(botTimer);
    botTimer = null;
    const { game, me, setup } = get();
    if (setup.opponent !== 'bot') return;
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

  const start = (setup: GameSetup, seed: number) => {
    if (botTimer) clearTimeout(botTimer);
    const g = buildGame(setup, seed);
    set({ game: g, setup, botRng: seed ^ 0x5bd1e995, view: homeScene(g.phase), selectedHand: null, menuCard: null, inspecting: null, error: null });
    scheduleBot();
  };

  // A placeholder game until one is started from the Play screen. The bot stays idle.
  const initialGame = buildGame(DEFAULT_SETUP, 1);

  return {
    game: initialGame,
    setup: DEFAULT_SETUP,
    me: 0,
    botRng: 1,
    view: homeScene(initialGame.phase),
    selectedHand: null,
    menuCard: null,
    inspecting: null,
    picked: [],
    error: null,

    send: null,
    setSend: (send) => set({ send }),
    startOnline: (setup, me, game) => {
      if (botTimer) clearTimeout(botTimer);
      const g = game ?? buildGame(setup, randomSeed());
      set({ game: g, setup, me, view: homeScene(g.phase), selectedHand: null, menuCard: null, inspecting: null, error: null, picked: [] });
    },
    receive: (game) => commit(game),
    applyRemote: (action) => {
      if (action.player === get().me) return 'Not your player';
      try {
        commit(applyAction(get().game, action));
        return null;
      } catch (e) {
        if (e instanceof EngineError) return e.message;
        throw e;
      }
    },

    togglePick: (id) => {
      const { picked, game } = get();
      const max = game.pending?.max ?? 1;
      if (picked.includes(id)) set({ picked: picked.filter((x) => x !== id) });
      else if (picked.length < max) set({ picked: [...picked, id] });
    },
    startGame: (setup, seed = randomSeed()) => start(setup, seed),
    rematch: () => {
      const { setup, me, startOnline } = get();
      if (setup.opponent !== 'online') return start(setup, randomSeed());
      // Online, only the host deals a new game; the guest receives it.
      if (me === 0) startOnline(setup, 0);
    },

    dispatch: (action) => {
      try {
        const { send, game } = get();
        if (send) {
          // Online guest: check the move here for a quick error, then let the host apply it.
          const problem = validate(game, action);
          if (problem) throw new EngineError(problem);
          set({ menuCard: null, selectedHand: null });
          send(action);
          return true;
        }
        const next = applyAction(game, action);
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

// Development builds only: lets test scripts load a prepared game (screenshots of rare cards).
if (__DEV__) (globalThis as { __mythsGame?: typeof useGame }).__mythsGame = useGame;
