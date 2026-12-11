import { applyAction, createGame, type GameState } from '../engine';
import { TEST_CATALOG, testDeck } from '../engine/testCards';
import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { actionLabel, activeCards, passedPlayer, canPlay, cardActions, choiceScenes, handTargets, isMultiPick, mainButton, offBoardOptions, oracleAction } from './interactions';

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
  it('offers meditate on ready characters, without making them glow', () => {
    const s = influence();
    expect(cardActions(s, 0, 'god').map((a) => a.type)).toEqual(['meditate']);
    expect(activeCards(s, 0, null).has('god')).toBe(false);
  });

  it('lists only legal targets for a hand card', () => {
    const s = influence();
    expect(handTargets(s, 0, 'spirit')).toEqual(['summoner']);
    expect(handTargets(s, 0, 'sword').sort()).toEqual(['god', 'summoner']);
    expect([...activeCards(s, 0, 'spirit')]).toEqual(['summoner']);
  });

  it('says who has just passed, until someone acts', () => {
    let s = influence();
    expect(passedPlayer(s)).toBeNull();
    s = applyAction(s, { type: 'pass', player: 0 });
    expect(passedPlayer(s)).toBe(0);
    // The opponent passes too: the phase ends and nobody shows as passed.
    s = applyAction(s, { type: 'pass', player: 1 });
    expect(s.phase).not.toBe('influence');
    expect(passedPlayer(s)).toBeNull();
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

describe('abilities on the board', () => {
  // Real cards: Asgard (P0) vs Takamagahara (P1), jumped to P0's influence.
  function real(): GameState {
    const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    Object.assign(s, { phase: 'influence', turn: 2, active: 0, priority: 0 });
    return s;
  }
  const put = (s: GameState, id: string, defId: string, power: number, carrier?: string) => {
    s.cards[id] = { id, defId, owner: 0, power, tired: false, attachments: [] };
    if (carrier) s.cards[carrier].attachments.push(id);
    else s.players[0].pantheon.push(id);
  };

  it('a carrier offers the abilities of its equipment, labelled with the printed text', () => {
    const s = real();
    put(s, 'eir', 'eir', 2);
    put(s, 'armor', 'norse_armor', 0, 'eir');
    const ability = cardActions(s, 0, 'eir').find((a) => a.type === 'useAbility' && a.card === 'armor');
    expect(ability).toBeDefined();
    expect(actionLabel(ability!, s)).toMatch(/^Norse Armor/i);
    expect(activeCards(s, 0, null).has('eir')).toBe(true);
    expect(activeCards(s, 0, null).has('armor')).toBe(false);
  });

  it('a choice travels to its options and only they are active', () => {
    let s = real();
    s.cards.thor = { id: 'thor', defId: 'thor', owner: 0, power: 3, tired: false, attachments: [] };
    s.players[0].oracles[0] = { cards: ['thor', ...s.players[0].oracles[0].cards], revealed: true };
    s = applyAction(s, { type: 'useAbility', player: 0, card: s.players[0].pantheonId, ability: 0 });
    expect(choiceScenes(s, 0)).toEqual(['oracles']);
    expect([...activeCards(s, 0, null)]).toEqual(['thor']);
    expect(mainButton(s, 0)).toMatchObject({ label: 'Cancel' }); // the move can still be taken back
    expect(mainButton(s, 1)).toMatchObject({ label: 'Opponent…', waiting: true });
  });

  it('an action card in hand offers Play with its printed text', () => {
    const s = real();
    s.cards.peace = { id: 'peace', defId: 'enforced_peace', owner: 0, power: 0, tired: false, attachments: [] };
    s.players[0].hand.push('peace');
    s.cards.enemy = { id: 'enemy', defId: 'karasu_tengu', owner: 1, power: 2, tired: false, attachments: [] };
    s.players[1].pantheon.push('enemy');
    expect(canPlay(s, 0, 'peace')).toBe(true);
    const [play] = cardActions(s, 0, 'peace');
    expect(actionLabel(play, s)).toBe('Play · Remove 1 POWER from an enemy character.');
  });
});

describe('choices of several cards and cards off the board', () => {
  it('"up to 2": taps collect cards, Done sends them (or none)', () => {
    const s = influence();
    s.resolving = { controller: 0, source: 'god', ability: 0, steps: [], choosingCosts: false, vars: {}, nums: {}, then: 'alternate' };
    s.pending = { player: 0, source: 'god', prompt: 'Up to 2', options: ['god', 'summoner'], min: 0, max: 2, cancellable: false, into: 'x' };
    expect(isMultiPick(s)).toBe(true);
    expect(mainButton(s, 0, []).label).toBe('Done · none');
    expect(mainButton(s, 0, ['god', 'summoner']).action).toEqual({ type: 'choose', player: 0, cards: ['god', 'summoner'] });
  });

  it('cards in your hand are picked from a list', () => {
    const s = influence();
    s.pending = { player: 0, source: 'god', prompt: 'Discard a card', options: ['sword', 'god'], min: 1, max: 1, cancellable: true, into: 'x' };
    expect(isMultiPick(s)).toBe(false);
    expect(offBoardOptions(s, 0)).toEqual(['sword']);
  });
});
