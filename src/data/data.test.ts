import { validateDeck } from '../engine';
import { simulateGame } from '../engine/simulate';
import { EASY } from '../engine/testCards';
import { ALL_CARDS, CATALOG, cardType, RAW_CARDS } from './catalog';
import { DEFAULT_DECKS, toDeck } from './decks';

describe('catalog', () => {
  it('builds every card from the JSON', () => {
    expect(ALL_CARDS).toHaveLength(RAW_CARDS.length);
    expect(ALL_CARDS.length).toBe(383);
  });

  it('maps card types and stats', () => {
    expect(CATALOG.NT001).toMatchObject({ kind: 'pantheon', name: 'ASGARD', startingReserve: 18, mythology: 'norse' });
    expect(CATALOG.NC001).toMatchObject({ kind: 'character', attack: 5, maxPower: 9, cost: 8, traits: ['GOD', 'WARRIOR', 'SUMMONER'] });
    expect(CATALOG.NQ001).toMatchObject({ kind: 'equipment', slot: 'weapon', attack: 2, maxPower: -1 });
    expect(cardType(CATALOG.NS001)).toBe('summon');
    expect(CATALOG.NS001).toMatchObject({ kind: 'equipment', summon: true, attack: 0, maxPower: -1 });
    expect(CATALOG.NA001).toMatchObject({ kind: 'action', timing: 'influence', battle: true });
  });

  it('reads UNIQUE, mythology locks and gods-only equipment', () => {
    expect(CATALOG.NC010.unique).toBe(true);
    expect(CATALOG.NQ005).toMatchObject({ requiresPantheon: true, godsOnly: true, unique: true });
    expect(CATALOG.NQ001.requiresPantheon).toBeUndefined();
  });

  it('keeps only the newest printing of a card', () => {
    expect(CATALOG.NC013).toBeUndefined();
    expect(CATALOG.NC013B).toMatchObject({ name: 'SURTUR', traits: ['GIANT'] });
    expect(ALL_CARDS.filter((d) => d.name === 'O-TENGU')).toHaveLength(1);
  });

  it('treats neutral and unknown cards as gray', () => {
    expect(CATALOG.UA002.mythology).toBe('gray');
    expect(CATALOG.UA001.mythology).toBe('gray');
  });
});

describe('default decks', () => {
  it.each(DEFAULT_DECKS.map((d) => [d.name, d] as const))('%s is legal', (_, list) => {
    expect(validateDeck(toDeck(list), CATALOG)).toEqual([]);
  });

  it('play full bot-vs-bot games with real cards', () => {
    const decks = [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] as const;
    for (let seed = 1; seed <= 30; seed++) {
      const r = simulateGame(seed, CATALOG, [decks[0], decks[1]], 200, undefined, EASY);
      expect(r.finished).toBe(true);
    }
  });

  it('every deck finishes games against every other deck', () => {
    DEFAULT_DECKS.forEach((a, i) =>
      DEFAULT_DECKS.forEach((b, j) => {
        if (i === j) return;
        const r = simulateGame(100 + i * 10 + j, CATALOG, [toDeck(a), toDeck(b)]);
        expect([a.name, b.name, r.finished]).toEqual([a.name, b.name, true]);
      }),
    );
  });
});

describe('structured abilities', () => {
  it('line up with the printed abilities of each card', () => {
    for (const def of ALL_CARDS) {
      if (!def.effects) continue;
      expect([def.id, def.effects.length]).toEqual([def.id, (def.abilities ?? []).length]);
      def.effects.forEach((e, i) => {
        if (!e) return;
        const printed = def.abilities![i].timing;
        expect([def.id, i, printed]).toEqual([def.id, i, e.timing]);
      });
    }
  });
});
