import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { chooseBotAction } from './bot';
import { note, noteTargets } from './log';
import { actingPlayers, applyAction, createGame } from './index';

describe('the log names its cards', () => {
  it('keeps each line with the cards it names, by id and definition', () => {
    let s = createGame({ seed: 7, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    let rng = 3;
    for (let i = 0; i < 400 && s.phase !== 'gameOver'; i++) {
      const p = actingPlayers(s)[0];
      if (p === undefined) break;
      const pick = chooseBotAction(s, p, rng);
      rng = pick.rng;
      s = applyAction(s, pick.action);
    }
    expect(s.logCards).toHaveLength(s.log.length);
    // A line that names a card ("P0 plays Thor") carries that card, whose name is in the text.
    const named = s.log.map((line, i) => ({ line, cards: s.logCards![i] })).filter((l) => l.cards.length > 0);
    expect(named.length).toBeGreaterThan(10);
    for (const l of named) for (const c of l.cards) expect(l.line).toContain(s.defs[c.def].name);
    expect(s.log.filter((l) => /^Offers:/.test(l)).every((l) => s.logCards![s.log.indexOf(l)].length === 0)).toBe(true);
  });

  it('adds the targets an effect acts on to the line that played the card', () => {
    const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    const [a, b] = [s.players[0].pantheonId, s.players[1].pantheonId];
    const hidden = s.players[1].hand[0];
    note(s, 'P0 uses Something', a);
    noteTargets(s, a, [b, hidden, a]);
    const name = s.defs[s.cards[b].defId].name;
    expect(s.log.at(-1)).toBe(`P0 uses Something → ${name}`);
    expect(s.logCards!.at(-1)!.map((c) => c.id)).toEqual([a, b]); // the card in the opponent's hand stays secret
  });

  it('lines up the card list for states made without one', () => {
    const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    s.log = ['earlier'];
    delete s.logCards;
    const id = s.players[0].pantheonId;
    note(s, 'later', id, id);
    expect(s.logCards).toEqual([[], [{ id, def: s.cards[id].defId }]]);
  });
});
