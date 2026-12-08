import { Platform } from 'react-native';
import { create } from 'zustand';
import { CONFIG } from '../config';
import { CATALOG } from '../data/catalog';
import type { DeckList } from '../data/decks';
import type { Action } from '../engine';
import { useGame } from '../store/gameStore';
import { fromView, viewFor, type GameView } from './view';

/** Messages between the phones (the relay passes them on untouched). */
export type GuestMessage = { t: 'join'; deck: DeckList; protocol: number } | { t: 'action'; action: Action };
export type HostMessage =
  | { t: 'state'; view: GameView }
  | { t: 'reject'; message: string }
  | { t: 'refuse'; message: string };
type RelayNotice = { t: 'relay'; peer?: boolean; error?: string };

export type Role = 'host' | 'guest';
export type OnlineStatus =
  /** Nothing online going on. */
  | 'idle'
  | 'connecting'
  /** Host: waiting for the guest to join. Guest: waiting for the host's game. */
  | 'waiting'
  | 'playing'
  /** In a game, but the other phone is disconnected (it may come back). */
  | 'opponentAway'
  | 'error';

interface Session {
  role: Role | null;
  code: string | null;
  status: OnlineStatus;
  /** Whether this phone is connected to the relay right now. */
  connected: boolean;
  error: string | null;
  host: (deck: DeckList) => void;
  join: (code: string, deck: DeckList) => void;
  leave: () => void;
}

export function newCode(random: () => number = Math.random): string {
  const { codeAlphabet, codeLength } = CONFIG.online;
  return Array.from({ length: codeLength }, () => codeAlphabet[Math.floor(random() * codeAlphabet.length)]).join('');
}

/**
 * The relay's address. The web version is served by the relay itself, so it
 * talks to the address it was loaded from; the phone app (and the Expo dev
 * server on port 8081) use the configured one.
 */
function relayUrl(): string {
  if (Platform.OS === 'web' && typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && location.port !== '8081')
    return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
  return CONFIG.online.relayUrl;
}

export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** The live connection (outside the store: it isn't UI state). */
let socket: WebSocket | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;
let stopSync: (() => void) | null = null;
let myDeck: DeckList | null = null;

export const useOnline = create<Session>()((set, get) => {
  const send = (msg: GuestMessage | HostMessage) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
  };
  const inGame = () => get().status === 'playing' || get().status === 'opponentAway';

  /** Host: send the guest its view of the current game. */
  const sendState = () => {
    const view = viewFor(useGame.getState().game, 1, CATALOG);
    view.state.log = view.state.log.slice(-CONFIG.online.logLines);
    view.state.logCards = view.state.logCards?.slice(-CONFIG.online.logLines);
    send({ t: 'state', view });
  };

  const fail = (error: string) => {
    get().leave();
    set({ status: 'error', error });
  };

  const onHostMessage = (msg: GuestMessage) => {
    if (msg.t === 'join') {
      if (msg.protocol !== CONFIG.online.protocol) {
        send({ t: 'refuse', message: 'Your app version is different from the host’s. Both players need the latest version.' });
        return;
      }
      // First join starts the game; a join during a game is the guest coming back.
      if (!inGame()) {
        useGame.getState().startOnline({ opponent: 'online', myDeck: myDeck!, opponentDeck: msg.deck }, 0);
        stopSync?.();
        stopSync = useGame.subscribe((s, prev) => {
          if (s.game !== prev.game) sendState();
        });
      }
      set({ status: 'playing' });
      sendState();
    } else if (msg.t === 'action') {
      const problem = useGame.getState().applyRemote(msg.action);
      if (problem) send({ t: 'reject', message: problem });
    }
  };

  const onGuestMessage = (msg: HostMessage) => {
    if (msg.t === 'state') {
      const game = fromView(msg.view, CATALOG);
      if (!inGame()) useGame.getState().startOnline({ opponent: 'online', myDeck: myDeck!, opponentDeck: myDeck! }, 1, game);
      else useGame.getState().receive(game);
      set({ status: 'playing' });
    } else if (msg.t === 'reject') {
      useGame.setState({ error: msg.message });
    } else if (msg.t === 'refuse') {
      fail(msg.message);
    }
  };

  const onRelay = (notice: RelayNotice) => {
    if (notice.error) return fail(notice.error);
    const { role } = get();
    if (notice.peer === false) {
      if (inGame()) set({ status: 'opponentAway' });
      return;
    }
    if (notice.peer === true) {
      if (role === 'guest') {
        if (!inGame()) set({ status: 'waiting' });
        send({ t: 'join', deck: myDeck!, protocol: CONFIG.online.protocol });
      }
      else if (inGame()) {
        set({ status: 'playing' });
        sendState();
      }
    }
  };

  const connect = () => {
    const { role, code } = get();
    if (!role || !code) return;
    const ws = new WebSocket(`${relayUrl()}/room/${code}?role=${role}`);
    socket = ws;
    ws.onopen = () => set({ connected: true });
    ws.onmessage = (e) => {
      let msg: GuestMessage | HostMessage | RelayNotice;
      try {
        msg = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (msg.t === 'relay') onRelay(msg);
      else if (get().role === 'host') onHostMessage(msg as GuestMessage);
      else onGuestMessage(msg as HostMessage);
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      set({ connected: false });
      // Keep trying while the session is on (phones lose signal, apps go to the background).
      if (get().role && get().status !== 'error') retry = setTimeout(connect, CONFIG.online.reconnectMs);
    };
  };

  const begin = (role: Role, code: string, deck: DeckList) => {
    get().leave();
    myDeck = deck;
    set({ role, code, status: role === 'host' ? 'waiting' : 'connecting', error: null });
    useGame.getState().setSend(role === 'guest' ? (action) => send({ t: 'action', action }) : null);
    connect();
  };

  return {
    role: null,
    code: null,
    status: 'idle',
    connected: false,
    error: null,
    host: (deck) => begin('host', newCode(), deck),
    join: (code, deck) => begin('guest', normalizeCode(code), deck),
    leave: () => {
      if (retry) clearTimeout(retry);
      retry = null;
      stopSync?.();
      stopSync = null;
      const ws = socket;
      socket = null;
      ws?.close(1000, 'Left');
      useGame.getState().setSend(null);
      set({ role: null, code: null, status: 'idle', connected: false, error: null });
    },
  };
});
