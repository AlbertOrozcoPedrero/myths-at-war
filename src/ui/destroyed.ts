import { locate, type GameState, type PlayerId } from '../engine';

/** Where a card went when it left play: a discard pile or exile, or gone altogether (a created card). */
function wentAway(after: GameState, id: string): boolean {
  if (!after.cards[id]) return true;
  const zone = locate(after, id).zone;
  return zone === 'godsDiscard' || zone === 'designDiscard' || zone === 'exile' || zone === 'none';
}

export interface Destroyed {
  /** Cards that left a pantheon or the battlefield for a discard pile, exile, or nowhere (they burn where they were). */
  cards: { id: string; p: PlayerId; zone: 'pantheon' | 'battle'; at: number }[];
  /** Equipment or summons destroyed off a character that's still in play (they lift off it, hover, then burn). */
  gear: { id: string; carrier: string }[];
}

/**
 * What was destroyed between two states, for the board's burn. Cards moved elsewhere (back to the pantheon after a
 * battle, to a hand, onto an oracle) don't count. Equipment on a destroyed character burns with it, so isn't listed.
 */
export function destroyedBetween(before: GameState, after: GameState): Destroyed {
  const out: Destroyed = { cards: [], gear: [] };
  for (const p of [0, 1] as PlayerId[]) {
    for (const [zone, key] of [['pantheon', 'pantheon'], ['battle', 'battlefield']] as const) {
      const now = new Set(after.players[p][key]);
      before.players[p][key].forEach((id, at) => {
        if (!now.has(id) && wentAway(after, id)) out.cards.push({ id, p, zone, at });
      });
      for (const carrier of before.players[p][key]) {
        if (!after.cards[carrier] || !now.has(carrier)) continue;
        const kept = new Set(after.cards[carrier].attachments);
        for (const g of before.cards[carrier].attachments) if (!kept.has(g) && wentAway(after, g)) out.gear.push({ id: g, carrier });
      }
    }
  }
  return out;
}
