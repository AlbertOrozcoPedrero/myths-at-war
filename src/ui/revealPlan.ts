import { CONFIG } from '../config';
import { abilityAt, type GameState, type PlayerId } from '../engine';

/** What one oracle does during a reveal, in ms from the start of the reveal. */
export interface OracleReveal {
  oracle: number;
  /** The card that flips face-up (or was already up, for an event finishing after a choice). */
  top: string;
  /** When it flips; null when it was already face-up. */
  flipAt: number | null;
  /** Events from this oracle that resolved and left, with when each shows it's done. */
  events: { id: string; resolveAt: number }[];
}

/** How long a resolved event takes to lift out and burn away (the two overlap). */
export function eventMs(): number {
  const u = CONFIG.ui;
  return Math.max(u.eventLiftMs, u.eventBurnDelayMs + u.eventBurnMs);
}

export interface RevealPlan {
  player: PlayerId;
  oracles: OracleReveal[];
  duration: number;
}

/**
 * The engine reveals a player's oracles in one go. This works out how to play it back from the states
 * before and after: each oracle that flipped, left to right, one at a time; an event stays face-up a
 * moment, then resolves and leaves. Events that wait for "after revealing your oracles" resolve at the end.
 */
export function planReveal(prev: GameState, next: GameState): RevealPlan | null {
  const step = next.oracleStep;
  if (!step || next.phase !== 'oracle') return null;
  const p = step.player;
  const u = CONFIG.ui;
  // A reorganization in the same move dropped the empty oracles first.
  const before = prev.players[p].oracles.filter((o) => prev.phase !== 'confrontation' || o.cards.length > 0);
  const after = next.players[p].oracles;
  const discarded = new Set(next.players.flatMap((pl) => pl.godsDiscard));
  const oracles: OracleReveal[] = [];
  const late: { o: OracleReveal; id: string }[] = [];
  let t = 0;
  for (let i = 0; i < after.length && i < before.length; i++) {
    const a = before[i];
    const b = after[i];
    if (a.cards.length === 0) continue;
    const gone = a.cards.filter((id) => !b.cards.includes(id) && discarded.has(id) && next.defs[next.cards[id].defId].kind === 'event');
    const flips = !a.revealed && (b.revealed || gone.length > 0);
    if (!flips && gone.length === 0) continue;
    const o: OracleReveal = { oracle: i, top: a.cards[0], flipAt: flips ? t : null, events: [] };
    oracles.push(o);
    if (flips) t += u.revealFlipMs;
    for (const id of gone) {
      if (flips && abilityAt(next, id, 0)?.afterReveal) {
        late.push({ o, id });
        continue;
      }
      // A freshly flipped event stays up a moment so you can see it before it resolves.
      if (flips) t += u.eventHoldMs;
      o.events.push({ id, resolveAt: t });
      t += eventMs();
    }
    t += u.revealGapMs;
  }
  for (const { o, id } of late) {
    o.events.push({ id, resolveAt: t });
    t += eventMs();
  }
  return oracles.length > 0 ? { player: p, oracles, duration: t } : null;
}
