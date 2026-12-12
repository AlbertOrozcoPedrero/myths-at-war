import { CONFIG } from '../config';
import { ownAttack, type GameState, type LogCard, type PlayerId } from '../engine';
import type { SceneId } from './scenes';

/** Where a target is shown: on one of the board's scenes, or off the board (a hand, a discard pile, a deck). */
export type PlayZone = SceneId | 'off';

/** A card played (a design card, an ability, the pantheon ability, an equipment or summon), shown after it resolves. */
export interface Play {
  player: PlayerId;
  /** The card that acted, and the face-up cards it acted on (from the log line that played it). */
  source: LogCard;
  targets: LogCard[];
  /** Targets whose numbers changed: what they showed before, kept on screen until the card pulses. */
  held: Record<string, { power: number; attack: number }>;
}

/** The log lines that play a card: "P0 uses X", "P1 plays X", "P0 equips X on Y". */
const PLAY_LINE = /^P([01]) (uses|plays|equips) /;

/** The lines written between two states (the log can be cut to its last lines online, so they're matched by content). */
export function newLines(before: GameState, after: GameState): number {
  if (after.log.length >= before.log.length && after.log[before.log.length - 1] === before.log[before.log.length - 1]) return before.log.length;
  // Cut: find where the earlier log's last line sits now, looking from the end.
  const last = before.log[before.log.length - 1];
  for (let i = after.log.length - 1; i >= 0; i--) if (after.log[i] === last) return i + 1;
  return after.log.length;
}

/** Every card played between `before` (nothing resolving) and `after` (everything resolved, every choice made). */
export function findPlays(before: GameState, after: GameState): Play[] {
  const cards = after.logCards;
  if (!cards) return [];
  const plays: Play[] = [];
  for (let i = newLines(before, after); i < after.log.length; i++) {
    const m = PLAY_LINE.exec(after.log[i]);
    const [source, ...targets] = cards[i] ?? [];
    if (!m || !source) continue;
    plays.push(makePlay(before, after, Number(m[1]) as PlayerId, source, targets));
  }
  return plays;
}

/** A play of `source` on `targets`, from the states before and after it. */
export function makePlay(before: GameState, after: GameState, player: PlayerId, source: LogCard, targets: LogCard[]): Play {
  const held: Play['held'] = {};
  for (const t of targets) {
    if (zoneOf(before, t.id) === 'off' || zoneOf(after, t.id) === 'off') continue;
    const was = { power: before.cards[t.id].power, attack: ownAttack(before, t.id) };
    if (was.power !== after.cards[t.id].power || was.attack !== ownAttack(after, t.id)) held[t.id] = was;
  }
  return { player, source, targets, held };
}

/** The scene a card shows on (a face-up oracle card counts), or 'off'. */
export function zoneOf(s: GameState, id: string): PlayZone {
  if (s.players.some((pl) => pl.battlefield.includes(id))) return 'battle';
  if (s.players.some((pl) => pl.pantheon.includes(id) || pl.pantheonId === id)) return 'pantheon';
  if (s.players.some((pl) => pl.oracles.some((o) => o.revealed && o.cards[0] === id))) return 'oracles';
  return 'off';
}

/**
 * The show's times (ms from its start): the card slides in (`playInMs`), pulses with its glow (`playPulseMs`; the
 * targets' new numbers show then), stays a moment (`playStayMs`) and slides back out (`playOutMs`, as fast as it slid in).
 */
export function playTimeline(speed: number): { pulseAt: number; outAt: number; ms: number } {
  const u = CONFIG.ui;
  const pulseAt = u.playInMs;
  const outAt = pulseAt + u.playPulseMs + u.playStayMs;
  return { pulseAt: pulseAt * speed, outAt: outAt * speed, ms: Math.round((outAt + u.playOutMs) * speed) };
}

/** How fast a play shows: yours at `playOwnSpeed` times theirs (1 today: the same). */
export const playSpeed = (play: Play, me: PlayerId) => (play.player === me ? CONFIG.ui.playOwnSpeed : 1);
