import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { createGame } from '../engine';
import { destroyedBetween } from './destroyed';
import { addCharacter, atPhase, defsOf } from './test/stage';

const base = () => atPhase(createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] }), 'influence', 0);

describe('destroyedBetween', () => {
  it('finds a destroyed character, and not one that only moved', () => {
    const before = base();
    const a = addCharacter(before, 0, 'pantheon');
    const b = addCharacter(before, 0, 'battlefield');
    const after: typeof before = JSON.parse(JSON.stringify(before));
    after.players[0].pantheon = [];
    after.players[0].godsDiscard.push(a);
    after.players[0].battlefield = [];
    after.players[0].pantheon.push(b);
    expect(destroyedBetween(before, after).cards).toEqual([{ id: a, p: 0, zone: 'pantheon', at: 0 }]);
  });

  it('finds equipment destroyed off a character that stays', () => {
    const before = base();
    const eq = defsOf(before, 0, 'equipment');
    const c = addCharacter(before, 0, 'pantheon', { gear: eq.slice(0, 2) });
    const [g1, g2] = before.cards[c].attachments;
    const after: typeof before = JSON.parse(JSON.stringify(before));
    after.cards[c].attachments = [g2];
    after.players[0].designDiscard.push(g1);
    expect(destroyedBetween(before, after)).toEqual({ cards: [], gear: [{ id: g1, carrier: c }] });
  });
});
