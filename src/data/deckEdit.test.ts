import { useDecks } from '../store/deckStore';
import { CATALOG } from './catalog';
import { decodeDeck, encodeDeck } from './deckCode';
import { addProblem, changeCount, countOf, deckProblems, emptyDeck, setPantheon } from './deckEdit';
import { DEFAULT_DECKS } from './decks';

describe('deck codes', () => {
  it.each(DEFAULT_DECKS.map((d) => [d.name, d] as const))('%s survives a round trip', (_, deck) => {
    const back = decodeDeck(encodeDeck(deck), deck.id, CATALOG);
    expect(back).toEqual({ id: deck.id, name: deck.name, pantheon: deck.pantheon, gods: deck.gods, design: deck.design });
  });

  it('keeps names with separators and accents', () => {
    const deck = { ...emptyDeck('x', 'olympus'), name: 'Zeus~100% ñ, *wow*' };
    expect(decodeDeck(encodeDeck(deck), 'x', CATALOG)).toMatchObject({ name: deck.name });
  });

  it('rejects codes that are not decks', () => {
    expect(decodeDeck('hello', 'x', CATALOG)).toHaveProperty('error');
    expect(decodeDeck('MAW2~A~asgard~ZZ999~', 'x', CATALOG)).toEqual({ error: 'Unknown card ZZ999' });
    expect(decodeDeck('MAW2~A~odin~~', 'x', CATALOG)).toHaveProperty('error');
  });

  it('turns down MAW1 codes (catalog codes, before the permanent ids)', () => {
    expect(decodeDeck('MAW1~A~NT001~~NQ001', 'x', CATALOG)).toEqual({ error: 'That deck code is from an older version of the game' });
  });
});

describe('editing a deck', () => {
  const greek = emptyDeck('g', 'olympus');

  it('adds and removes copies within the limits', () => {
    let d = changeCount(greek, CATALOG.minotaur, 1, CATALOG); // MINOTAUR
    d = changeCount(d, CATALOG.minotaur, 1, CATALOG);
    expect(addProblem(d, CATALOG.minotaur, CATALOG)).toMatch(/At most 2/);
    expect(changeCount(d, CATALOG.minotaur, 1, CATALOG).gods.minotaur).toBe(2);
    d = changeCount(changeCount(d, CATALOG.minotaur, -1, CATALOG), CATALOG.minotaur, -1, CATALOG);
    expect(d.gods).toEqual({});
  });

  it('allows one copy of a unique card and puts design cards in the design deck', () => {
    const d = changeCount(greek, CATALOG.trident, 1, CATALOG);
    expect(d.design).toEqual({ trident: 1 });
    expect(addProblem(d, CATALOG.trident, CATALOG)).toMatch(/At most 1/);
  });

  it('GODs and GODDESSes are limited to one copy, like UNIQUE cards', () => {
    const d = changeCount(greek, CATALOG.ares, 1, CATALOG); // ARES, a GOD
    expect(addProblem(d, CATALOG.ares, CATALOG)).toMatch(/At most 1/);
  });

  it('holds at most 2 BATTLE cards in total, whatever their names', () => {
    const battles = Object.values(CATALOG).filter((c) => c.traits.includes('BATTLE') && !c.requiresPantheon && c.era === CATALOG[greek.pantheon].era);
    expect(battles.length).toBeGreaterThanOrEqual(3);
    let d = changeCount(greek, battles[0], 1, CATALOG);
    d = changeCount(d, battles[1], 1, CATALOG);
    expect(addProblem(d, battles[2], CATALOG)).toMatch(/At most 2 BATTLE/);
    const over = { ...d, design: { ...d.design, [battles[2].id]: 1 } };
    expect(deckProblems(over, CATALOG)).toContainEqual(expect.stringMatching(/At most 2 BATTLE cards/));
  });

  it('stops at the deck size', () => {
    let d = greek;
    for (const def of Object.values(CATALOG)) for (let i = 0; i < 2; i++) d = changeCount(d, def, 1, CATALOG);
    expect(countOf(d.gods)).toBe(20);
    expect(countOf(d.design)).toBe(30);
  });

  it('drops cards locked to another mythology when the pantheon changes', () => {
    const d = changeCount(changeCount(greek, CATALOG.trident, 1, CATALOG), CATALOG.pegasus, 1, CATALOG);
    expect(setPantheon(d, 'asgard', CATALOG).design).toEqual({ pegasus: 1 });
    expect(addProblem(setPantheon(greek, 'asgard', CATALOG), CATALOG.trident, CATALOG)).toMatch(/greek pantheon/);
  });

  it('reports why an unfinished deck cannot be played', () => {
    expect(deckProblems(greek, CATALOG).join(' ')).toMatch(/20 cards/);
    expect(deckProblems(DEFAULT_DECKS[2], CATALOG)).toEqual([]);
  });
});

describe('saved decks', () => {
  it('saves, replaces and deletes decks', () => {
    const { save, remove } = useDecks.getState();
    save(emptyDeck('a', 'olympus', 'One'));
    save(emptyDeck('b', 'asgard', 'Two'));
    save({ ...emptyDeck('a', 'olympus'), name: 'One again' });
    expect(useDecks.getState().decks.map((d) => d.name)).toEqual(['Two', 'One again']);
    remove('b');
    expect(useDecks.getState().decks.map((d) => d.id)).toEqual(['a']);
  });
});
