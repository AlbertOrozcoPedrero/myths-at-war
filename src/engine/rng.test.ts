import { nextRandom, shuffle } from './rng';

describe('seeded rng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = nextRandom(42);
    const b = nextRandom(42);
    expect(a).toEqual(b);
    expect(nextRandom(a.state)).toEqual(nextRandom(b.state));
  });

  it('returns values in [0, 1)', () => {
    let s = 7;
    for (let i = 0; i < 1000; i++) {
      const r = nextRandom(s);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(1);
      s = r.state;
    }
  });

  it('shuffles deterministically without losing or mutating items', () => {
    const deck = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = shuffle(deck, 123);
    const b = shuffle(deck, 123);
    expect(a).toEqual(b);
    expect([...a.items].sort()).toEqual(deck);
    expect(deck).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(shuffle(deck, 124).items).not.toEqual(a.items);
  });
});
