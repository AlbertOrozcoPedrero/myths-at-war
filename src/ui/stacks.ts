import { attackOf, maxPowerOf, type GameState } from '../engine';

/**
 * Identical characters shown as one card with a ×N count, so a crowded pantheon stays readable. Two cards stack only
 * when everything you'd see on them matches: the same card, tired or not, POWER, STRENGTH, max POWER and the same
 * equipment (by card, and whether each piece is tired), plus anything `extra` says about them (e.g. glowing or not).
 */
export function stackKey(state: GameState, id: string, extra = ''): string {
  const c = state.cards[id];
  const gear = c.attachments.map((g) => `${state.cards[g].defId}${state.cards[g].tired ? '~' : ''}`).sort();
  return [c.defId, c.tired ? 't' : 'r', c.power, attackOf(state, id), maxPowerOf(state, id), gear.join('+'), extra].join('|');
}

/** The cards grouped in order of first appearance: the first of each group stands for it, with how many it holds. */
export function stackCards(state: GameState, ids: string[], extra: (id: string) => string = () => ''): { id: string; count: number; members: string[] }[] {
  const groups = new Map<string, { id: string; count: number; members: string[] }>();
  for (const id of ids) {
    const key = stackKey(state, id, extra(id));
    const g = groups.get(key);
    if (g) {
      g.count++;
      g.members.push(id);
    } else groups.set(key, { id, count: 1, members: [id] });
  }
  return [...groups.values()];
}

/**
 * The order with each stack's cards side by side, at the place of its first card. Kept as the board's order, so when a
 * card's state changes and it leaves its stack it shows right next to it, not wherever it happened to be.
 */
export function compactOrder(state: GameState, ordered: string[], extra: (id: string) => string = () => ''): string[] {
  return stackCards(state, ordered, extra).flatMap((g) => g.members);
}
