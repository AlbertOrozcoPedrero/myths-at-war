import { CATALOG } from '../../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../../data/decks';
import { applyAction, createGame, legalActions } from '../index';
import type { GameState, PlayerId } from '../types';
import type { AbilityDef } from './types';

// Effect-language pieces tested on a stand-in card whose ability is written right here.
function influence(): GameState {
  const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  s.phase = 'influence';
  s.turn = 2;
  s.active = 0;
  s.priority = 0;
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, power = 0, zone: 'pantheon' | 'hand' | 'battlefield' = 'pantheon') {
  const id = `p${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
/** A resource (Norn) with a custom INFLUENCE ability. */
function source(s: GameState, ability: Omit<AbilityDef, 'timing'>) {
  const defId = `test${n++}`;
  s.defs[defId] = { ...CATALOG['NR002'], id: defId, effects: [{ timing: 'influence', ...ability }] };
  return put(s, 0, defId);
}
const use = (s: GameState, card: string) => applyAction(s, { type: 'useAbility', player: 0, card, ability: 0 });
const pick = (s: GameState, cards: string[], player: PlayerId = 0) => applyAction(s, { type: 'choose', player, cards });
const option = (s: GameState, i: number, player: PlayerId = 0) => applyAction(s, { type: 'chooseOption', player, option: i });

describe('effect language: amounts, choices and conditions', () => {
  it('counted amounts with a maximum: gain 1 POWER per your character, max 3', () => {
    let s = influence();
    for (let i = 0; i < 4; i++) put(s, 0, 'NC011', 1);
    const src = source(s, { costs: [], effects: [{ type: 'gainReserve', player: 'you', amount: { count: { who: 'you' }, max: 3 } }] });
    const before = s.players[0].reserve;
    s = use(s, src);
    expect(s.players[0].reserve).toBe(before + 3);
  });

  it('each player counts for themselves', () => {
    let s = influence();
    put(s, 0, 'NC011', 1);
    put(s, 1, 'JC009', 1);
    put(s, 1, 'JC009', 1);
    const src = source(s, { costs: [], effects: [{ type: 'gainReserve', player: 'each', amount: { count: { who: 'you' } } }] });
    const [r0, r1] = [s.players[0].reserve, s.players[1].reserve];
    s = use(s, src);
    expect([s.players[0].reserve, s.players[1].reserve]).toEqual([r0 + 1, r1 + 2]);
  });

  it('drain, then use the POWER removed', () => {
    let s = influence();
    const enemy = put(s, 1, 'JC009', 3);
    const mine = put(s, 0, 'NC011', 0);
    const src = source(s, {
      costs: [],
      effects: [
        { type: 'drain', target: { choose: { who: 'enemy' }, prompt: 'Drain' } },
        { type: 'addPower', target: { choose: { who: 'you' }, prompt: 'Give' }, amount: { removed: true } },
      ],
    });
    s = use(s, src);
    s = pick(s, [enemy]);
    s = pick(s, [mine]);
    expect(s.cards[enemy].power).toBe(0);
    expect(s.cards[mine].power).toBe(3);
  });

  it('picking several cards ("up to 2"), including none', () => {
    let s = influence();
    const a = put(s, 1, 'JC009', 2);
    const b = put(s, 1, 'JC009', 2);
    put(s, 1, 'JC009', 2);
    const src = source(s, {
      costs: [],
      effects: [{ type: 'removePower', target: { choose: { who: 'enemy' }, prompt: 'Up to 2', min: 0, max: 2 }, amount: 1 }],
    });
    s = use(s, src);
    expect(s.pending).toMatchObject({ min: 0, max: 2 });
    expect(legalActions(s, 0).some((a) => a.type === 'choose' && a.cards.length === 0)).toBe(true);
    s = pick(s, [a, b]);
    expect([s.cards[a].power, s.cards[b].power]).toEqual([1, 1]);
  });

  it('labelled choice made by the opponent', () => {
    let s = influence();
    const src = source(s, {
      costs: [],
      effects: [
        {
          type: 'choice',
          by: 'opponent',
          prompt: 'Pick one',
          labels: ['You lose 2', 'They gain 2'],
          branches: [[{ type: 'loseReserve', player: 'opponent', amount: 2 }], [{ type: 'gainReserve', player: 'you', amount: 2 }]],
        },
      ],
    });
    const r0 = s.players[0].reserve;
    s = use(s, src);
    expect(s.pending).toMatchObject({ player: 1, labels: ['You lose 2', 'They gain 2'] });
    s = option(s, 1, 1);
    expect(s.players[0].reserve).toBe(r0 + 2);
    expect(s.priority).toBe(1);
  });

  it('choose a number, then use it', () => {
    let s = influence();
    const mine = put(s, 0, 'NC011', 0);
    const src = source(s, {
      costs: [],
      effects: [
        { type: 'chooseNumber', prompt: 'How much?', min: 1, max: 3, into: 'x' },
        { type: 'addPower', target: { ref: 'self' }, amount: { number: 'x' } },
        { type: 'addPower', target: { choose: { who: 'you' }, prompt: 'Give' }, amount: { number: 'x' } },
      ],
    });
    s = use(s, src);
    expect(s.pending?.labels).toEqual(['1', '2', '3']);
    s = option(s, 2);
    s = pick(s, [mine]);
    expect(s.cards[mine].power).toBe(3);
  });

  it('conditions pick a branch', () => {
    let s = influence();
    put(s, 0, 'NC011', 1);
    const src = source(s, {
      costs: [],
      effects: [
        {
          type: 'if',
          test: { amount: { count: { who: 'you' } }, atLeast: 2 },
          then: [{ type: 'gainReserve', player: 'you', amount: 5 }],
          else: [{ type: 'gainReserve', player: 'you', amount: 1 }],
        },
      ],
    });
    const r0 = s.players[0].reserve;
    s = use(s, src);
    expect(s.players[0].reserve).toBe(r0 + 1);
  });

  it('distribute POWER one at a time', () => {
    let s = influence();
    const a = put(s, 0, 'NC011', 0);
    const b = put(s, 0, 'NC011', 0);
    const src = source(s, { costs: [], effects: [{ type: 'distribute', amount: 3, target: { choose: { who: 'you' }, prompt: 'Give 1 POWER' } }] });
    s = use(s, src);
    s = pick(s, [a]);
    s = pick(s, [b]);
    expect(s.pending?.prompt).toContain('1 left');
    s = pick(s, [a]);
    expect([s.cards[a].power, s.cards[b].power]).toEqual([2, 1]);
    expect(s.pending).toBeNull();
  });

  it('discard a card from your hand as a cost', () => {
    let s = influence();
    const card = put(s, 0, 'NA001', 0, 'hand');
    const src = source(s, {
      costs: [{ type: 'discard', target: { choose: { kinds: ['action', 'equipment'] }, prompt: 'Discard' } }],
      effects: [{ type: 'draw', amount: 2 }],
    });
    const hand = s.players[0].hand.length;
    s = use(s, src);
    expect(s.pending?.options).toContain(card);
    s = pick(s, [card]);
    expect(s.players[0].designDiscard).toContain(card);
    expect(s.players[0].hand.length).toBe(hand - 1 + 2);
  });
});
