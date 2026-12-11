import { create } from 'zustand';
import { CONFIG } from '../config';
import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck, type DeckList } from '../data/decks';
import { actingPlayers, applyAction, createGame, EngineError, other, validate, type Action, type BattleResult, type GameState, type LogCard, type PlayerId } from '../engine';
import { chooseBotAction } from '../engine/bot';
import { useSettings } from './settingsStore';
import { choiceScenes } from '../ui/interactions';
import { findPlays, playSpeed, playTimeline, type Play } from '../ui/playShow';
import { battleState } from '../ui/test/stage';
import { planReveal, type RevealPlan } from '../ui/revealPlan';
import { homeScene, type SceneId } from '../ui/scenes';

export type Opponent = 'bot' | 'online';

/** `Omit` for each member of a union (a plain `Omit` would merge them). */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/**
 * The end of a turn, played out on screen before the next turn starts (the engine does it in one go):
 * the resolution (both armies, their STRENGTH clashing, the result), then the reorganization. The oracle
 * reveal plays out the same way: one oracle at a time, events resolving in place.
 */
export type ShowStep =
  | { id: number; kind: 'resolution'; turn: number; before: GameState; result: BattleResult }
  | { id: number; kind: 'reorganization'; turn: number }
  | { id: number; kind: 'reveal'; turn: number; plan: RevealPlan; startDelay: number }
  | { id: number; kind: 'offers'; turn: number; offers: [number, number]; before: GameState }
  /** Cards played from the oracles as a phase ends: the board waits on the oracles while they fly off. */
  | { id: number; kind: 'deploy'; turn: number }
  /** A card played, once it has resolved: it rises big, beams to its targets and their numbers change (`ms` long). */
  | { id: number; kind: 'play'; turn: number; play: Play; ms: number };

const bannerMs = () => CONFIG.ui.phaseBannerOpenMs + CONFIG.ui.phaseBannerMs + CONFIG.ui.phaseBannerCollapseMs;

/** How long each show step lasts (its banner, then its own animation). */
export function showStepMs(step: ShowStep) {
  const u = CONFIG.ui;
  if (step.kind === 'reveal') return step.startDelay + step.plan.duration + u.revealGapMs;
  if (step.kind === 'offers') return u.offerPauseMs + u.offerFlipMs + u.offerHoldMs;
  if (step.kind === 'deploy') return u.deployFlyMs + u.deployHoldMs;
  if (step.kind === 'play') return step.ms;
  return step.kind === 'resolution' ? bannerMs() + u.clashInMs + clashGatherMs(step.before) + u.clashPauseMs + u.clashMs + u.resolutionHoldMs : bannerMs() + u.reorganizationHoldMs;
}

/**
 * The numbers a card shows while a play that changes it waits in the show: the ones before, until the play's beam
 * has reached it (the first such play in the queue counts). Null = show the card as it is.
 */
export function heldNumbers(s: Pick<GameStore, 'show' | 'landed'>, id: string): { power: number; attack: number } | null {
  for (const [k, step] of s.show.entries()) {
    if (step.kind !== 'play' || !step.play.held[id]) continue;
    return k === 0 && s.landed.includes(id) ? null : step.play.held[id];
  }
  return null;
}

/** How long the STRENGTH numbers take to fly into the totals: one after another per army, both armies at once. */
export function clashGatherMs(before: GameState): number {
  const n = Math.max(before.players[0].battlefield.length, before.players[1].battlefield.length);
  return n > 0 ? (n - 1) * CONFIG.ui.clashStepMs + CONFIG.ui.clashFlyMs : 0;
}

/** Whether a face-up oracle card of either player went into play between these states. */
export function deployed(prev: GameState, next: GameState): boolean {
  const inPlay = (id: string) => next.players.some((q) => [...q.pantheon, ...q.battlefield].some((c) => c === id || next.cards[c]?.attachments.includes(id)));
  return prev.players.some((pl) => pl.oracles.some((o) => o.revealed && !!o.cards[0] && inPlay(o.cards[0])));
}

/** Cards you drew wait while the end of the turn plays (not during a reveal). */
export const holdsDraws = (show: ShowStep[]) => !!show[0] && show[0].kind !== 'reveal';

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
  /** Card shown in the full card view; a character's unit opens on page `inspectingPage` (0 = the character). */
  inspecting: string | null;
  inspectingPage: number;
  /** Cards from a play log line in the full card view, as a carousel (the card that acted, then its targets), from `start`. */
  inspectingLog: { cards: LogCard[]; start: number } | null;
  /** The hand is expanded over the board; `handSpot` is the hand card in the spotlight. */
  handOpen: boolean;
  /** Your own order of the hand cards (UI only: the engine's hand order never changes). */
  handOrder: string[];
  /** Your own order of your pantheon and battlefield cards (looks only; the engine's order is unchanged). */
  boardOrder: { pantheon: string[]; battle: string[] };
  /** The board card a dragged hand card would land on if let go now. */
  dropHover: string | null;
  /** Cards you drew that are still flying from the deck to your hand (first = next to land). */
  drawQueue: string[];
  /** Counts games started, so per-game UI (the phase banner) knows a new game began. */
  gameNo: number;
  /** The end-of-turn show; the first step is on screen. Input waits until it's over (a tap skips a step). */
  show: ShowStep[];
  skipShow: () => void;
  /** Targets the current play's beam has reached: they show their new numbers (until then, the ones before). */
  landed: string[];
  land: (ids: string[]) => void;
  /** A show step's animation has really finished (a play's slide-out): go on to the next step now. */
  stepDone: (id: number) => void;
  /** Test scenarios: plays these show steps now, as if the game had made them. */
  stageShow: (steps: DistributiveOmit<ShowStep, 'id'>[]) => void;
  /** The last banner that has played (see bannerKey); the middle line hides its name until then, and the Power offer's coins wait for it. */
  bannerDone: string | null;
  setBannerDone: (key: string) => void;
  landDraw: () => void;
  handSpot: string | null;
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
  inspect: (id: string | null, page?: number) => void;
  inspectLog: (cards: LogCard[] | null, start?: number) => void;
  togglePick: (id: string) => void;
  openHand: (open: boolean) => void;
  spotHand: (id: string | null) => void;
  setHandOrder: (order: string[]) => void;
  setBoardOrder: (zone: 'pantheon' | 'battle', order: string[]) => void;
  setDropHover: (id: string | null) => void;
  clearError: () => void;
}

let botTimer: ReturnType<typeof setTimeout> | null = null;
let showTimer: ReturnType<typeof setTimeout> | null = null;
let showId = 0;
/** Where the play being made started (the state before it), until it has resolved with every choice made. */
let playStart: GameState | null = null;
let errorTimer: ReturnType<typeof setTimeout> | null = null;

const randomSeed = () => Date.now() % 2147483647;

function buildGame(setup: GameSetup, seed: number): GameState {
  // Online, the host's setting decides (the host builds the game).
  const fastAssign = useSettings.getState().assignMode === 'fast';
  return createGame({ seed, catalog: CATALOG, decks: [toDeck(setup.myDeck), toDeck(setup.opponentDeck)], fastAssign });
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
    // Cards you drew from your design deck fly into your hand (see HandShelf).
    const before = prev.players[me];
    const after = next.players[me];
    const drawnCount = Math.max(0, before.designDeck.length - after.designDeck.length);
    const drawn = after.hand.filter((id) => !before.hand.includes(id)).slice(-drawnCount);
    const view = travel.includes(get().view) ? get().view : travel[0];
    // A battle was fought: play the resolution, then (unless an empty reserve ended the game) the reorganization.
    const steps: ShowStep[] = [];
    // A card played (by either player) shows once it has fully resolved, every choice made.
    if (!playStart && !prev.pending && !prev.resolving) playStart = prev;
    if (!next.pending && !next.resolving) {
      if (playStart) {
        for (const play of findPlays(playStart, next)) steps.push({ id: ++showId, kind: 'play', turn: next.turn, play, ms: playTimeline(playSpeed(play, me)).ms });
      }
      playStart = null;
    }
    // Cards left the oracles for the field as the phase moved on: let them fly before the board scrolls away.
    if (reset && deployed(prev, next)) steps.push({ id: ++showId, kind: 'deploy', turn: prev.turn });
    // Both offers are in: show the opponent's before moving on.
    if (prev.phase === 'offer' && next.phase !== 'offer') steps.push({ id: ++showId, kind: 'offers', turn: prev.turn, offers: next.offers as [number, number], before: prev });
    if (next.lastBattle && next.lastBattle.turn !== prev.lastBattle?.turn) steps.push({ id: ++showId, kind: 'resolution', turn: prev.turn, before: prev, result: next.lastBattle });
    const reserveOut = next.phase === 'gameOver' && next.players.some((pl) => pl.reserve <= 0);
    // A reorganization was played (usually after the battle; Samsara moves it before Assignment).
    if ((next.reorganizations ?? 0) > (prev.reorganizations ?? 0) && !reserveOut) steps.push({ id: ++showId, kind: 'reorganization', turn: prev.turn });
    // Oracles revealed: flip them one by one, after the phase banner and any cards being drawn.
    const plan = planReveal(prev, next);
    if (plan) {
      const banner = prev.phase !== next.phase || prev.turn !== next.turn ? bannerMs() : 0;
      const draws = drawn.length * (CONFIG.ui.drawArrangeMs + CONFIG.ui.drawFlyMs);
      steps.push({ id: ++showId, kind: 'reveal', turn: next.turn, plan, startDelay: banner + draws + CONFIG.ui.revealGapMs });
    }
    set({
      game: next,
      botRng,
      ...(drawnCount > 0 && drawn.length > 0 ? { drawQueue: [...get().drawQueue, ...drawn] } : {}),
      ...(JSON.stringify(next.pending) !== JSON.stringify(prev.pending) ? { picked: [] } : {}),
      ...(reset || answered ? { view: homeScene(next.phase), selectedHand: null, menuCard: null } : {}),
      ...(view ? { view, selectedHand: null, menuCard: null } : {}),
      ...(steps.length > 0 ? { show: [...get().show, ...steps], handOpen: false, handSpot: null, inspecting: null } : {}),
    });
    if (steps.length > 0) runShow();
    scheduleBot();
  };

  /** Times the current show step; when the show is over, play goes on. */
  const runShow = () => {
    if (showTimer) clearTimeout(showTimer);
    showTimer = null;
    const step = get().show[0];
    if (!step) return scheduleBot();
    // A play's own animation says when it's done (`stepDone`): it starts a little after this (a render, its layout,
    // the phone's animation start), so a timer of its exact length cut its slide-out short (the card vanished or
    // jumped). The timer stays as a safety net, with some slack.
    showTimer = setTimeout(endStep, showStepMs(step) + (step.kind === 'play' ? CONFIG.ui.playDoneSlackMs : 0));
  };
  const endStep = () => {
    set({ show: get().show.slice(1), landed: [] });
    runShow();
  };

  const scheduleBot = () => {
    if (botTimer) clearTimeout(botTimer);
    botTimer = null;
    const { game, me, setup } = get();
    if (setup.opponent !== 'bot') return;
    const bot = other(me);
    if (!actingPlayers(game).includes(bot) || get().show.length > 0) return;
    botTimer = setTimeout(() => {
      botTimer = null;
      const { game: g, botRng } = get();
      if (!actingPlayers(g).includes(bot) || get().show.length > 0) return;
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
    if (showTimer) clearTimeout(showTimer);
    playStart = null;
    const g = buildGame(setup, seed);
    set({ gameNo: get().gameNo + 1, game: g, setup, botRng: seed ^ 0x5bd1e995, view: homeScene(g.phase), selectedHand: null, menuCard: null, inspecting: null, handOpen: false, handSpot: null, handOrder: [], boardOrder: { pantheon: [], battle: [] }, dropHover: null, drawQueue: [...g.players[get().me].hand], show: [], error: null });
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
    inspectingPage: 0,
    inspectingLog: null,
    picked: [],
    error: null,
    handOpen: false,
    handSpot: null,
    handOrder: [],
    boardOrder: { pantheon: [], battle: [] },
    dropHover: null,
    drawQueue: [],
    gameNo: 0,
    show: [],
    skipShow: () => get().show.length > 0 && endStep(),
    landed: [],
    land: (ids) => set({ landed: [...get().landed, ...ids] }),
    stepDone: (id) => {
      if (get().show[0]?.id === id) endStep();
    },
    stageShow: (steps) => {
      set({ show: [...get().show, ...steps.map((st) => ({ ...st, id: ++showId }) as ShowStep)] });
      if (get().show.length === steps.length) runShow();
    },
    bannerDone: null,
    setBannerDone: (key) => set({ bannerDone: key }),
    landDraw: () => set({ drawQueue: get().drawQueue.slice(1) }),
    openHand: (open) => set({ handOpen: open, handSpot: null }),
    spotHand: (id) => set({ handSpot: id }),
    setHandOrder: (order) => set({ handOrder: order }),
    setBoardOrder: (zone, order) => set({ boardOrder: { ...get().boardOrder, [zone]: order } }),
    setDropHover: (id) => get().dropHover !== id && set({ dropHover: id }),

    send: null,
    setSend: (send) => set({ send }),
    startOnline: (setup, me, game) => {
      if (botTimer) clearTimeout(botTimer);
      if (showTimer) clearTimeout(showTimer);
      const g = game ?? buildGame(setup, randomSeed());
      set({ gameNo: get().gameNo + 1, game: g, setup, me, view: homeScene(g.phase), selectedHand: null, menuCard: null, inspecting: null, handOpen: false, handSpot: null, handOrder: [], boardOrder: { pantheon: [], battle: [] }, dropHover: null, drawQueue: [...g.players[me].hand], show: [], error: null, picked: [] });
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
      // Picking one card: a new pick replaces the old one.
      else if (max === 1) set({ picked: [id] });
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
    // A card read from its own unit fan keeps the fan open behind it, so closing the carousel goes back to the fan.
    inspect: (id, page = 0) => set({ inspecting: id, inspectingPage: page, inspectingLog: null, ...(id && get().menuCard !== id ? { menuCard: null } : {}) }),
    inspectLog: (cards, start = 0) => set({ inspectingLog: cards && cards.length > 0 ? { cards, start } : null, inspecting: null, menuCard: null }),
    clearError: () => set({ error: null }),
  };
});

// Development builds only: lets test scripts load a prepared game (screenshots of rare cards), and play
// your side with the bot's choice (`__mythsPlayMe()`) to film whole games.
if (__DEV__) {
  const g = globalThis as { __mythsGame?: typeof useGame; __mythsPlayMe?: () => boolean; __mythsBattle?: (mine: number[], theirs: number[]) => void };
  g.__mythsGame = useGame;
  g.__mythsPlayMe = () => {
    const { game, me, botRng, dispatch, show } = useGame.getState();
    if (show.length > 0 || !actingPlayers(game).includes(me)) return false;
    dispatch(chooseBotAction(game, me, botRng).action);
    return true;
  };
  // A battle with these STRENGTH numbers (yours, then the opponent's), fought right away: plain characters of each
  // side's mythology on the battlefields, and both players pass the confrontation.
  g.__mythsBattle = (mine, theirs) => {
    const { game, me } = useGame.getState();
    useGame.setState({ game: battleState(game, me, mine, theirs), show: [] });
    useGame.getState().dispatch({ type: 'pass', player: me });
  };
}
