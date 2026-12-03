import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { actingPlayers, applyAction, createGame, validate, type GameState } from '../engine';
import { chooseBotAction } from '../engine/bot';
import { simulateGame } from '../engine/simulate';
import { fromView, HIDDEN_ID, viewFor } from './view';

const decks = () => [toDeck(DEFAULT_DECKS[2]), toDeck(DEFAULT_DECKS[4])] as [ReturnType<typeof toDeck>, ReturnType<typeof toDeck>];

describe('what the guest sees', () => {
  it('never shows the host hand, either deck or face-down oracle cards', () => {
    let checked = 0;
    simulateGame(3, CATALOG, decks(), 200, (s) => {
      const v = viewFor(s, 1, CATALOG).state;
      for (const id of s.players[0].hand) expect(v.cards[id].defId).toBe(HIDDEN_ID);
      for (const id of [...s.players[0].designDeck, ...s.players[1].designDeck]) expect(v.cards[id].defId).toBe(HIDDEN_ID);
      for (const o of s.players[0].oracles)
        o.cards.forEach((id, i) => {
          if (!(o.revealed && i === 0)) expect(v.cards[id].defId).toBe(HIDDEN_ID);
        });
      for (const id of s.players[1].hand) expect(v.cards[id].defId).toBe(s.cards[id].defId);
      for (const id of s.players[0].pantheon) expect(v.cards[id].defId).toBe(s.cards[id].defId);
      expect(v.rng).toBe(0);
      expect('defs' in v).toBe(false);
      if (s.pending && s.pending.player === 0) expect(v.pending?.options).toBeUndefined();
      checked++;
    });
    expect(checked).toBeGreaterThan(50);
  });

  it("keeps the host's offer secret until both have offered", () => {
    const s = applyAction(createGame({ seed: 1, catalog: CATALOG, decks: decks() }), { type: 'offer', player: 0, amount: 4 });
    const v = fromView(viewFor(s, 1, CATALOG), CATALOG);
    expect(v.offers).toEqual([0, null]);
    expect(actingPlayers(v)).toEqual([1]);
  });

  it('is enough to play: a guest deciding only from its view always makes legal moves', () => {
    for (const seed of [1, 2, 3]) {
      let s: GameState = createGame({ seed, catalog: CATALOG, decks: decks() });
      let rng = seed;
      let illegal = 0;
      while (s.phase !== 'gameOver' && s.turn <= 100) {
        const p = actingPlayers(s)[0];
        const seen = p === 1 ? fromView(viewFor(s, 1, CATALOG), CATALOG) : s;
        const choice = chooseBotAction(seen, p, rng);
        rng = choice.rng;
        if (validate(s, choice.action)) {
          illegal++;
          break;
        }
        s = applyAction(s, choice.action);
      }
      expect([seed, illegal, s.phase]).toEqual([seed, 0, 'gameOver']);
    }
  });
});
