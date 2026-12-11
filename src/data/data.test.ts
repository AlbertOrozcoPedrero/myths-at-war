import { validateDeck } from '../engine';
import { simulateGame } from '../engine/simulate';
import { EASY } from '../engine/testCards';
import { ALL_CARDS, CATALOG, cardType, RAW_CARDS } from './catalog';
import { numberCatalog } from './catalogOrder';
import raw from './cards.json';
import { DEFAULT_DECKS, toDeck } from './decks';

describe('catalog', () => {
  it('builds every card from the JSON', () => {
    expect(ALL_CARDS).toHaveLength(RAW_CARDS.length);
    expect(ALL_CARDS.length).toBe(747);
    expect(ALL_CARDS.filter((d) => d.unplayable).length).toBeLessThanOrEqual(325);
  });

  it('maps card types and stats', () => {
    expect(CATALOG.asgard).toMatchObject({ kind: 'pantheon', name: 'ASGARD', startingReserve: 18, mythology: 'norse' });
    expect(CATALOG.odin).toMatchObject({ kind: 'character', attack: 5, maxPower: 9, cost: 8, traits: ['GOD', 'WARRIOR', 'SUMMONER'] });
    expect(CATALOG.axe).toMatchObject({ kind: 'equipment', slot: 'weapon', attack: 2, maxPower: -1 });
    expect(cardType(CATALOG.laguz)).toBe('summon');
    expect(CATALOG.laguz).toMatchObject({ kind: 'equipment', summon: true, attack: 0, maxPower: -1 });
    expect(CATALOG.the_fall_of_baldr).toMatchObject({ kind: 'action', timing: 'influence', battle: true });
  });

  it('reads UNIQUE, mythology locks and gods-only equipment', () => {
    expect(CATALOG.fenrir.unique).toBe(true);
    expect(CATALOG.mjolnir).toMatchObject({ requiresPantheon: true, godsOnly: true, unique: true });
    expect(CATALOG.axe.requiresPantheon).toBeUndefined();
  });

  it('keeps only the newest printing of a card', () => {
    expect(CATALOG.surtur_first_print).toBeUndefined();
    expect(CATALOG.surtur).toMatchObject({ name: 'SURTUR', traits: ['GIANT'] });
    expect(ALL_CARDS.filter((d) => d.name === 'O-TENGU')).toHaveLength(1);
  });

  it('has catalog codes and order up to date (else run npm run renumber)', () => {
    const cards = (raw as { cards: { id: string; code?: string }[] }).cards;
    const expected = numberCatalog(cards as never[]).map(({ card, code }) => `${(card as { id: string }).id} ${code ?? '-'}`);
    expect(cards.map((c) => `${c.id} ${c.code ?? '-'}`)).toEqual(expected);
  });

  it('gives every card a permanent id and orders the catalog by the user\'s rules', () => {
    expect(new Set(RAW_CARDS.map((c) => c.id)).size).toBe(RAW_CARDS.length);
    expect(RAW_CARDS.every((c) => /^[a-z][a-z0-9_]*$/.test(c.id))).toBe(true);
    const code = (id: string) => CATALOG[id].code;
    expect([code('asgard'), code('odin'), code('loki'), code('thor')]).toEqual(['NT0001', 'NC0001', 'NC0002', 'NC0003']);
    // Era I of every mythology before any ERA II card; Japanese right after Norse.
    const firstEra2 = ALL_CARDS.findIndex((d) => d.era === 2);
    expect(ALL_CARDS.slice(firstEra2).every((d) => d.era === 2)).toBe(true);
    expect(ALL_CARDS.findIndex((d) => d.mythology === 'japanese')).toBeLessThan(ALL_CARDS.findIndex((d) => d.mythology === 'greek'));
    // Summons: higher MAX POWER first (-1 before -2).
    const norseSummons = ALL_CARDS.filter((d) => d.mythology === 'norse' && d.era === 1 && cardType(d) === 'summon').map((d) => (d.kind === 'equipment' ? d.maxPower : 0));
    expect([...norseSummons].sort((a, b) => b - a)).toEqual(norseSummons);
  });

  it('treats neutral and unknown cards as gray', () => {
    expect(CATALOG.pain_and_life.mythology).toBe('gray');
  });

  it('has no two cards with the same name', () => {
    const seen = new Map<string, string>();
    const dups: string[] = [];
    for (const d of ALL_CARDS) {
      const key = d.name.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
      if (seen.has(key)) dups.push(`${seen.get(key)} = ${d.id} ${d.name}`);
      else seen.set(key, d.id);
    }
    expect(dups).toEqual([]);
  });

  it('reads the new mythologies and moved cards', () => {
    expect(CATALOG.loka).toMatchObject({ kind: 'pantheon', mythology: 'hindu', era: 2 });
    expect(CATALOG.sedna.mythology).toBe('native');
    expect(CATALOG.abode_of_apsu).toMatchObject({ name: 'ABODE OF APSU', mythology: 'sumerian' });
    expect(CATALOG.yoni).toMatchObject({ name: 'YONI', mythology: 'hindu' });
    expect(CATALOG.abode_of_apsu.unplayable).toBeUndefined();
  });
});

describe('default decks', () => {
  it('rejects cards that are not playable yet', () => {
    const list = DEFAULT_DECKS[0];
    const deck = toDeck(list);
    // Every card is playable now (2026-12-10): a stand-in card waits for its abilities.
    const catalog = { ...CATALOG, brigid: { ...CATALOG.brigid, unplayable: true } };
    const errors = validateDeck({ ...deck, gods: ['brigid', ...deck.gods.slice(1)] }, catalog);
    expect(errors).toContain("BRIGID isn't playable yet");
  });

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
