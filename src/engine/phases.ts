import type { GameState, TurnPhase } from './types';

/** A turn's phases in their usual order. The End of turn always follows and is not a phase. */
export const DEFAULT_TURN: TurnPhase[] = ['oracle', 'influence', 'assignment', 'confrontation', 'reorganization'];

/** Assignment is the first part of Confrontation: moving CONFRONTATION moves both. */
const block = (p: TurnPhase): TurnPhase[] => (p === 'confrontation' || p === 'assignment' ? ['assignment', 'confrontation'] : [p]);

/**
 * The order with `move` placed before or after another phase (World Renewal, Samsara, Ganesha).
 * With `current` (this turn), phases already played can't move and nothing moves into the past:
 * the order is returned unchanged.
 */
export function movePhase(order: TurnPhase[], move: TurnPhase, where: { before?: TurnPhase; after?: TurnPhase }, current?: TurnPhase): TurnPhase[] {
  const moving = block(move).filter((p) => order.includes(p));
  const target = where.before ?? where.after;
  if (!target || moving.length === 0) return order;
  const anchors = block(target);
  if (anchors.some((a) => moving.includes(a))) return order;
  const played = current ? order.indexOf(current) : -1;
  const at = (p: TurnPhase) => order.indexOf(p);
  if (moving.some((p) => at(p) <= played)) return order;
  const anchor = where.before ? anchors[0] : anchors[anchors.length - 1];
  if (where.before && at(anchor) <= played) return order;
  const rest = order.filter((p) => !moving.includes(p));
  const i = rest.indexOf(anchor);
  if (i < 0) return order;
  rest.splice(where.before ? i : i + 1, 0, ...moving);
  return rest;
}

/** The phase of the turn order being played now. During reorganization the engine's `phase` stays on the last one. */
export function currentStep(s: Pick<GameState, 'phase' | 'turnStep'>): TurnPhase {
  return s.turnStep === 'reorganization' ? 'reorganization' : (s.phase as TurnPhase);
}
