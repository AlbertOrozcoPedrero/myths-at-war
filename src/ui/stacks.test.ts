import { createGame } from '../engine';
import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { compactOrder, stackCards } from './stacks';
import { addCharacter, atPhase, defsOf } from './test/stage';

describe('stacks', () => {
  const base = () => {
    const g = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    return atPhase(g, 'influence', 0);
  };

  it('stacks identical cards and keeps a changed one next to its stack', () => {
    const s = base();
    const def = defsOf(s, 0, 'plain')[0];
    const ids = [0, 1, 2, 3].map((i) => addCharacter(s, 0, 'pantheon', i % 2 ? { power: 9 + i } : { def, power: 2 }));
    const more = addCharacter(s, 0, 'pantheon', { def, power: 2 });
    const order = compactOrder(s, [...ids, more]);
    expect(order).toEqual([ids[0], ids[2], more, ids[1], ids[3]]);
    expect(stackCards(s, order).map((g) => g.count)).toEqual([3, 1, 1]);
    // The last copy changes: it leaves the stack but stays right after it.
    s.cards[more].tired = true;
    expect(stackCards(s, order).map((g) => g.id)).toEqual([ids[0], more, ids[1], ids[3]]);
  });

  it('keeps equipment apart', () => {
    const s = base();
    const def = defsOf(s, 0, 'plain')[0];
    const eq = defsOf(s, 0, 'equipment');
    const a = addCharacter(s, 0, 'pantheon', { def, power: 2, gear: eq.slice(0, 2) });
    const b = addCharacter(s, 0, 'pantheon', { def, power: 2, gear: eq.slice(0, 2) });
    const c = addCharacter(s, 0, 'pantheon', { def, power: 2, gear: eq.slice(0, 1) });
    expect(stackCards(s, [a, b, c]).map((g) => g.count)).toEqual([2, 1]);
  });
});
