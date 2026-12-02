import { applyAction, createGame, type GameState } from '../engine';
import { TEST_CATALOG, testDeck } from '../engine/testCards';
import { activeCards, cardActions, handTargets, mainButton, oracleAction } from './interactions';

function influence(): GameState {
  let s = createGame({ seed: 1, catalog: TEST_CATALOG, decks: [testDeck('t-pan-norse'), testDeck('t-pan-greek')] });
  s = applyAction(s, { type: 'offer', player: 0, amount: 2 });
  s = applyAction(s, { type: 'offer', player: 1, amount: 1 });
  s = applyAction(s, { type: 'chooseFirst', player: 0, goFirst: true });
  s.phase = 'influence';
  s.oracleStep = null;
  s.priority = 0;
  const add = (id: string, defId: string, power: number, zone: 'pantheon' | 'hand') => {
    s.cards[id] = { id, defId, owner: 0, power, tired: false, attachments: [] };
    s.players[0][zone].push(id);
  };
  add('god', 't-god', 3, 'pantheon');
  add('summoner', 't-summoner', 3, 'pantheon');
  add('sword', 't-sword', 0, 'hand');
  add('spirit', 't-spirit', 0, 'hand');
  return s;
}

describe('board interactions', () => {
  it('offers meditate on ready characters', () => {
    const s = influence();
    expect(cardActions(s, 0, 'god').map((a) => a.type)).toEqual(['meditate']);
    expect(activeCards(s, 0, null).has('god')).toBe(true);
  });

  it('lists only legal targets for a hand card', () => {
    const s = influence();
    expect(handTargets(s, 0, 'spirit')).toEqual(['summoner']);
    expect(handTargets(s, 0, 'sword').sort()).toEqual(['god', 'summoner']);
    expect([...activeCards(s, 0, 'spirit')]).toEqual(['summoner']);
  });

  it('main button passes on your turn and waits on the opponent', () => {
    const s = influence();
    expect(mainButton(s, 0)).toMatchObject({ label: 'Pass', action: { type: 'pass' } });
    expect(mainButton(s, 1)).toMatchObject({ label: 'Opponent…', waiting: true });
  });

  it('tapping a revealed oracle adds POWER during your oracle step', () => {
    let s = createGame({ seed: 1, catalog: TEST_CATALOG, decks: [testDeck('t-pan-norse'), testDeck('t-pan-greek')] });
    s = applyAction(s, { type: 'offer', player: 0, amount: 2 });
    s = applyAction(s, { type: 'offer', player: 1, amount: 1 });
    s = applyAction(s, { type: 'chooseFirst', player: 0, goFirst: true });
    const i = s.players[0].oracles.findIndex((o) => o.revealed);
    expect(oracleAction(s, 0, i)).toEqual({ type: 'distribute', player: 0, oracle: i });
    expect(oracleAction(s, 1, i)).toBeNull();
    expect(mainButton(s, 0).label).toBe('Confirm');
  });
});
