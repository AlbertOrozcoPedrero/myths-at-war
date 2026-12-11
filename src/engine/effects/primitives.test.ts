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
  s.defs[defId] = { ...CATALOG['norn'], id: defId, effects: [{ timing: 'influence', ...ability }] };
  return put(s, 0, defId);
}
const use = (s: GameState, card: string) => applyAction(s, { type: 'useAbility', player: 0, card, ability: 0 });
const pick = (s: GameState, cards: string[], player: PlayerId = 0) => applyAction(s, { type: 'choose', player, cards });
const option = (s: GameState, i: number, player: PlayerId = 0) => applyAction(s, { type: 'chooseOption', player, option: i });

describe('effect language: amounts, choices and conditions', () => {
  it('counted amounts with a maximum: gain 1 POWER per your character, max 3', () => {
    let s = influence();
    for (let i = 0; i < 4; i++) put(s, 0, 'harald', 1);
    const src = source(s, { costs: [], effects: [{ type: 'gainReserve', player: 'you', amount: { count: { who: 'you' }, max: 3 } }] });
    const before = s.players[0].reserve;
    s = use(s, src);
    expect(s.players[0].reserve).toBe(before + 3);
  });

  it('each player counts for themselves', () => {
    let s = influence();
    put(s, 0, 'harald', 1);
    put(s, 1, 'karasu_tengu', 1);
    put(s, 1, 'karasu_tengu', 1);
    const src = source(s, { costs: [], effects: [{ type: 'gainReserve', player: 'each', amount: { count: { who: 'you' } } }] });
    const [r0, r1] = [s.players[0].reserve, s.players[1].reserve];
    s = use(s, src);
    expect([s.players[0].reserve, s.players[1].reserve]).toEqual([r0 + 1, r1 + 2]);
  });

  it('drain, then use the POWER removed', () => {
    let s = influence();
    const enemy = put(s, 1, 'karasu_tengu', 3);
    const mine = put(s, 0, 'harald', 0);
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
    const a = put(s, 1, 'karasu_tengu', 2);
    const b = put(s, 1, 'karasu_tengu', 2);
    put(s, 1, 'karasu_tengu', 2);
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
    const mine = put(s, 0, 'harald', 0);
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
    put(s, 0, 'harald', 1);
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
    const a = put(s, 0, 'harald', 0);
    const b = put(s, 0, 'harald', 0);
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
    const card = put(s, 0, 'the_fall_of_baldr', 0, 'hand');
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

/** Put a card on top of P's first oracle. */
function onOracle(s: GameState, p: PlayerId, defId: string, revealed: boolean) {
  const id = `p${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power: 0, tired: false, attachments: [] };
  s.players[p].oracles[0] = { cards: [id, ...s.players[p].oracles[0].cards], revealed };
  return id;
}

describe('effect language: lasting rules, oracles and hands', () => {
  it('no one can meditate this turn', () => {
    let s = influence();
    const thor = put(s, 0, 'harald', 1);
    const src = source(s, { costs: [], effects: [{ type: 'rule', rule: { kind: 'noMeditate' }, duration: 'turn' }] });
    s = use(s, src);
    s.priority = 0;
    expect(() => applyAction(s, { type: 'meditate', player: 0, card: thor })).toThrow('No one can meditate');
  });

  it('a cancelled card can’t use its abilities until end of turn', () => {
    let s = influence();
    const norn = put(s, 1, 'norn');
    const src = source(s, { costs: [], effects: [{ type: 'silence', target: { choose: { who: 'enemy', kinds: ['resource'] }, prompt: 'Cancel' }, duration: 'turn' }] });
    s = use(s, src);
    s = pick(s, [norn]);
    expect(legalActions(s, 1).some((a) => a.type === 'useAbility' && a.card === norn)).toBe(false);
  });

  it('mortals can’t be destroyed this turn', () => {
    let s = influence();
    const harald = put(s, 1, 'harald', 1);
    const src = source(s, {
      costs: [],
      effects: [
        { type: 'rule', rule: { kind: 'indestructible', filter: { mortal: true } }, duration: 'turn' },
        { type: 'destroy', target: { all: { who: 'enemy' } } },
      ],
    });
    s = use(s, src);
    expect(s.players[1].pantheon).toContain(harald);
  });

  it('festivals are discarded without effect while the rule lasts', () => {
    let s = influence();
    const src = source(s, { costs: [], effects: [{ type: 'rule', rule: { kind: 'festivalsCancelled' }, duration: 'untilYourNextInfluence' }] });
    s = use(s, src);
    const lights = onOracle(s, 1, 'northern_lights', false);
    const src2 = source(s, { costs: [], effects: [{ type: 'revealOracle', target: { choose: { zones: ['oracleHidden'] }, prompt: 'Reveal' } }] });
    s.priority = 0;
    s = use(s, src2);
    s = pick(s, [lights]);
    expect(s.players[1].godsDiscard).toContain(lights);
    expect(s.log.join('\n')).toContain('discarded without effect');
  });

  it('revealing an event mid-ability resolves it for its holder', () => {
    let s = influence();
    const harald = put(s, 1, 'harald', 1);
    put(s, 1, 'harald', 1);
    const raid = onOracle(s, 1, 'up_helly_aa', false); // Up Helly Aa: your warriors +1 STRENGTH
    const src = source(s, { costs: [], effects: [{ type: 'revealOracle', target: { choose: { zones: ['oracleHidden'] }, prompt: 'Reveal' } }] });
    s = use(s, src);
    s = pick(s, [raid]);
    expect(s.players[1].godsDiscard).toContain(raid);
    expect(s.modifiers.some((m) => m.card === harald && m.attack === 1)).toBe(true);
  });

  it('peek at an oracle and discard an event (Lady of Darkness)', () => {
    let s = influence();
    const ev = onOracle(s, 1, 'ragnarok', false);
    const src = source(s, { costs: [], effects: [{ type: 'peekOracle', target: { choose: { zones: ['oracleHidden', 'oracle'] }, prompt: 'Look' }, discardEvent: 'may' }] });
    s = use(s, src);
    s = pick(s, [ev]);
    expect(s.pending).toMatchObject({ labels: ['Leave it', 'Discard it'], reveal: [ev] });
    s = option(s, 1);
    expect(s.players[1].godsDiscard).toContain(ev);
  });

  it('a new oracle from your discarded cards', () => {
    let s = influence();
    const a = put(s, 0, 'harald');
    const b = put(s, 0, 'groa');
    s.players[0].pantheon = s.players[0].pantheon.filter((x) => x !== a && x !== b);
    s.players[0].godsDiscard.push(a, b);
    const oracles = s.players[0].oracles.length;
    const src = source(s, { costs: [], effects: [{ type: 'newOracle', from: { all: { who: 'you', zones: ['discard'] } } }] });
    s = use(s, src);
    expect(s.players[0].oracles.length).toBe(oracles + 1);
    expect(s.players[0].oracles.at(-1)!.cards.sort()).toEqual([a, b].sort());
  });

  it('copy one trait of another character, permanently', () => {
    let s = influence();
    const tengu = put(s, 1, 'karasu_tengu', 1);
    const harald = put(s, 0, 'harald', 1);
    const src = source(s, {
      costs: [],
      effects: [{ type: 'copyTrait', from: { choose: { who: 'enemy' }, prompt: 'From' }, target: { choose: { who: 'you' }, prompt: 'To' } }],
    });
    s = use(s, src);
    s = pick(s, [tengu]);
    s = pick(s, [harald]);
    const label = s.pending!.labels![0];
    s = option(s, 0);
    expect(s.modifiers).toContainEqual({ card: harald, addTraits: [label], permanent: true });
  });

  it('extra cost for each action card played (Eclipse)', () => {
    let s = influence();
    const src = source(s, { costs: [], effects: [{ type: 'rule', rule: { kind: 'actionTax', phase: 'influence', who: 'all', pay: 'reserve' }, duration: 'turn' }] });
    s = use(s, src);
    s.priority = 0;
    const card = put(s, 0, 'the_fall_of_baldr', 0, 'hand');
    s.defs['the_fall_of_baldr'] = { ...CATALOG['the_fall_of_baldr'], timing: 'influence', cost: 0, effects: [{ timing: 'influence', costs: [], effects: [] }] } as never;
    const r0 = s.players[0].reserve;
    s = applyAction(s, { type: 'playCard', player: 0, card });
    expect(s.players[0].reserve).toBe(r0 - 1);
  });
});

describe('tiring and readying', () => {
  it('tiring only chooses ready cards, readying only tired ones, without the card saying so', () => {
    let s = influence();
    const ready = put(s, 1, 'karasu_tengu', 1);
    const tired = put(s, 1, 'karasu_tengu', 1);
    s.cards[tired].tired = true;
    const tire = source(s, { costs: [], effects: [{ type: 'tire', target: { choose: { who: 'enemy' }, prompt: 'Tire' } }] });
    s = use(s, tire);
    expect(s.pending?.options).toEqual([ready]);
    s = pick(s, [ready], 0);
    const wake = source(s, { costs: [], effects: [{ type: 'ready', target: { choose: { who: 'enemy' }, prompt: 'Ready' } }] });
    const fresh = put(s, 1, 'karasu_tengu', 1);
    s.priority = 0;
    s = use(s, wake);
    expect(s.pending?.options).toEqual([ready, tired]);
    expect(s.pending?.options).not.toContain(fresh);
  });
});

describe('effect language: control and battle resolutions', () => {
  it('taking control is permanent; destroyed, the card goes to its owner’s discard', () => {
    let s = influence();
    const tengu = put(s, 1, 'karasu_tengu', 1);
    const src = source(s, { costs: [], effects: [{ type: 'takeControl', until: 'permanent', target: { choose: { who: 'enemy' }, prompt: 'Take' } }] });
    s = use(s, src);
    s = pick(s, [tengu]);
    expect(s.players[0].pantheon).toContain(tengu);
    expect(s.cards[tengu].owner).toBe(1);
    const kill = source(s, { costs: [], effects: [{ type: 'destroy', target: { all: { who: 'you', name: 'KARASU TENGU' } } }] });
    s.priority = 0;
    s.defs[s.cards[tengu].defId].name = 'KARASU TENGU';
    s = use(s, kill);
    expect(s.players[1].godsDiscard).toContain(tengu);
  });

  it('Puk: the character comes back after your next move', () => {
    let s = influence();
    const tengu = put(s, 1, 'karasu_tengu', 1);
    const src = source(s, { costs: [], effects: [{ type: 'takeControl', until: 'nextMove', target: { choose: { who: 'enemy' }, prompt: 'Take' } }] });
    s = use(s, src);
    s = pick(s, [tengu]);
    expect(s.players[0].pantheon).toContain(tengu);
    s = applyAction(s, { type: 'pass', player: 1 });
    expect(s.players[0].pantheon).toContain(tengu); // the opponent's pass changes nothing
    const harald = put(s, 0, 'harald', 1);
    s = applyAction(s, { type: 'meditate', player: 0, card: harald });
    expect(s.players[1].pantheon).toContain(tengu);
  });

  it('the owner decides which army a moved character fights for', () => {
    let s = influence();
    const tengu = put(s, 1, 'karasu_tengu', 1);
    const src = source(s, { costs: [], effects: [{ type: 'moveToBattlefieldOwnerPicksArmy', target: { choose: { who: 'enemy' }, prompt: 'Move' } }] });
    s = use(s, src);
    s = pick(s, [tengu]);
    expect(s.pending).toMatchObject({ player: 1 });
    s = option(s, 1, 1);
    expect(s.players[0].battlefield).toContain(tengu);
    expect(s.borrowed).toMatchObject([{ card: tengu, owner: 1, until: 'turn' }]);
  });

  it('The Black Ant: the battle winner takes a resource with cost ≤ the margin', () => {
    let s = influence();
    const norn = put(s, 1, 'norn');
    put(s, 0, 'thor', 5, 'battlefield'); // Thor
    s.battleMode = { mode: 'stealResource', card: norn };
    s.phase = 'confrontation';
    s.priority = 0;
    s = applyAction(s, { type: 'pass', player: 0 });
    s = applyAction(s, { type: 'pass', player: 1 });
    expect(s.lastBattle!.margin).toBeGreaterThanOrEqual(2);
    expect(s.pending?.options).toContain(norn);
    s = pick(s, [norn]);
    expect(s.players[0].pantheon).toContain(norn);
  });
});

describe('answers: actions, Rivers of Power, Loki', () => {
  it('extra costs apply to every action except passing (meditate, abilities)', () => {
    let s = influence();
    const harald = put(s, 0, 'harald', 1);
    const src = source(s, { costs: [], effects: [{ type: 'rule', rule: { kind: 'actionTax', phase: 'influence', who: 'all', pay: 'reserve' }, duration: 'turn' }] });
    s = use(s, src);
    const r1 = s.players[1].reserve;
    s = applyAction(s, { type: 'pass', player: 1 }); // passing costs nothing
    expect(s.players[1].reserve).toBe(r1);
    const r0 = s.players[0].reserve;
    s = applyAction(s, { type: 'meditate', player: 0, card: harald });
    expect(s.players[0].reserve).toBe(r0 - 1);
    expect(s.cards[harald].tired).toBe(true);
  });

  it("Jason's Ships: an ability first takes 1 POWER from one of your characters", () => {
    let s = influence();
    s.phase = 'confrontation';
    const a = put(s, 0, 'harald', 2, 'battlefield');
    s.rules.push({ rule: { kind: 'actionTax', phase: 'confrontation', who: 'all', pay: 'character' }, owner: 1, turn: s.turn, until: 'turn' });
    const defId = `test${n++}`;
    s.defs[defId] = { ...CATALOG['norn'], id: defId, effects: [{ timing: 'confrontation', costs: [], effects: [{ type: 'gainReserve', player: 'you', amount: 1 }] }] };
    const src = put(s, 0, defId);
    s = applyAction(s, { type: 'useAbility', player: 0, card: src, ability: 0 });
    expect(s.pending?.prompt).toContain('extra cost');
    s = pick(s, [a]);
    expect(s.cards[a].power).toBe(1);
  });

  it('Rivers of Power: four picks, the same character can be picked again', () => {
    let s = influence();
    s.phase = 'confrontation';
    const a = put(s, 0, 'harald', 5, 'battlefield');
    put(s, 0, 'groa', 1, 'battlefield');
    const rivers = put(s, 0, 'rivers_of_power', 0, 'hand');
    s = applyAction(s, { type: 'playCard', player: 0, card: rivers });
    if (s.pending?.prompt.startsWith('Who plays')) s = pick(s, [a]); // the printed cost's payer
    const r0 = s.players[0].reserve;
    for (let i = 0; i < 4; i++) s = pick(s, [a]);
    expect(s.pending).toBeNull();
    expect(s.players[0].reserve).toBe(r0 + 4);
  });

  it('Loki on the battlefield moves any of your characters; in the pantheon only himself', () => {
    let s = influence();
    s.phase = 'confrontation';
    const loki = put(s, 0, 'loki', 3, 'battlefield');
    const harald = put(s, 0, 'harald', 2);
    s = applyAction(s, { type: 'useAbility', player: 0, card: loki, ability: 0 });
    s = pick(s, [harald]);
    expect(s.players[0].battlefield).toContain(harald);

    let t = influence();
    t.phase = 'confrontation';
    const loki2 = put(t, 0, 'loki', 3);
    put(t, 0, 'harald', 2);
    t = applyAction(t, { type: 'useAbility', player: 0, card: loki2, ability: 0 });
    expect(t.pending).toBeNull();
    expect(t.players[0].battlefield).toContain(loki2);
  });
});
