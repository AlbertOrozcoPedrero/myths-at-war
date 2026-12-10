import { CONFIG } from '../config';
import { applyAction, createGame, legalActions, validate, validateDeck, armyAttack } from './index';
import type { Action, GameState, PlayerId } from './index';
import { TEST_CATALOG, testDeck } from './testCards';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const newGame = (seed = 1) =>
  createGame({ seed, catalog: TEST_CATALOG, decks: [testDeck('t-pan-norse'), testDeck('t-pan-greek')] });

const run = (s: GameState, ...actions: Action[]) => actions.reduce(applyAction, s);

/** A game where P0 plays first and turn 1's oracle step for P0 is waiting. */
function startedGame(seed = 1) {
  return run(
    newGame(seed),
    { type: 'offer', player: 0, amount: 2 },
    { type: 'offer', player: 1, amount: 1 },
    { type: 'chooseFirst', player: 0, goFirst: true },
  );
}

let extra = 0;
/** Test-only: put a new card straight into a zone. */
function put(s: GameState, p: PlayerId, defId: string, power: number, zone: 'pantheon' | 'battlefield' | 'hand' = 'pantheon') {
  const id = `x${extra++}`;
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}

/** Test-only: jump to an alternating phase with an empty board. */
function at(phase: 'influence' | 'assignment' | 'confrontation', seed = 1): GameState {
  const s = startedGame(seed);
  s.phase = phase;
  s.oracleStep = null;
  s.priority = s.active;
  s.passes = 0;
  return s;
}

const passBoth = (s: GameState) => run(s, { type: 'pass', player: s.priority }, { type: 'pass', player: s.priority === 0 ? 1 : 0 });

// ---------------------------------------------------------------------------

describe('setup', () => {
  it('deals 4 oracles of 5 cards and draws 5', () => {
    const s = newGame();
    for (const pl of s.players) {
      expect(pl.oracles).toHaveLength(4);
      expect(pl.oracles.every((o) => o.cards.length === 5 && !o.revealed)).toBe(true);
      expect(pl.hand).toHaveLength(5);
      expect(pl.designDeck).toHaveLength(25);
    }
    expect(s.players[0].reserve).toBe(18);
    expect(s.players[1].reserve).toBe(20);
  });

  it('is identical for the same seed', () => {
    expect(newGame(5)).toEqual(newGame(5));
    expect(newGame(5)).not.toEqual(newGame(6));
  });
});

describe('POWER offer', () => {
  it('adds each offer to the opponent and lets the higher offer choose', () => {
    let s = run(newGame(), { type: 'offer', player: 0, amount: 1 }, { type: 'offer', player: 1, amount: 3 });
    expect(s.players[0].reserve).toBe(18 + 3);
    expect(s.players[1].reserve).toBe(20 + 1);
    expect(s.phase).toBe('chooseFirst');
    expect(s.chooser).toBe(1);
    expect(validate(s, { type: 'chooseFirst', player: 0, goFirst: true })).not.toBeNull();
    s = applyAction(s, { type: 'chooseFirst', player: 1, goFirst: false });
    expect(s.active).toBe(0);
    expect(s.phase).toBe('oracle');
  });

  it('on a tie, the higher starting reserve plays first', () => {
    const s = run(newGame(), { type: 'offer', player: 0, amount: 2 }, { type: 'offer', player: 1, amount: 2 });
    expect(s.active).toBe(1); // Greek test realm starts at 20
  });

  it('rejects offers outside 1–4 and double offers', () => {
    const s = newGame();
    expect(validate(s, { type: 'offer', player: 0, amount: 0 })).not.toBeNull();
    expect(validate(s, { type: 'offer', player: 0, amount: 5 })).not.toBeNull();
    const after = applyAction(s, { type: 'offer', player: 0, amount: 1 });
    expect(validate(after, { type: 'offer', player: 0, amount: 2 })).not.toBeNull();
  });
});

describe('oracle and distribution', () => {
  it('reveals the top of each oracle and sends events to the discard', () => {
    const s = startedGame();
    const me = s.players[0];
    const revealedOrEvent = me.oracles.every((o) => o.revealed || o.cards.length === 4);
    expect(revealedOrEvent).toBe(true);
    for (const id of me.godsDiscard) expect(s.defs[s.cards[id].defId].kind).toBe('event');
  });

  it('gives 1 move to the active player and 2 to the other on turn 1', () => {
    let s = startedGame();
    expect(s.oracleStep!.movesLeft).toBe(1);
    s = applyAction(s, { type: 'confirmDistribution', player: 0 });
    expect(s.oracleStep!.player).toBe(1);
    expect(s.oracleStep!.movesLeft).toBe(2);
  });

  it('moves POWER from the reserve and can be reset', () => {
    let s = startedGame();
    const i = s.players[0].oracles.findIndex((o) => o.revealed);
    const before = s.players[0].reserve;
    s = applyAction(s, { type: 'distribute', player: 0, oracle: i });
    expect(s.players[0].reserve).toBe(before - 1);
    expect(validate(s, { type: 'distribute', player: 0, oracle: i })).toBe('No moves left');
    s = applyAction(s, { type: 'resetDistribution', player: 0 });
    expect(s.players[0].reserve).toBe(before);
    expect(s.oracleStep!.movesLeft).toBe(1);
  });

  it('once a turn, any time in Distribution, a face-up card with no POWER can go to the gods discard', () => {
    let s = startedGame();
    const me = () => s.players[0];
    const i = me().oracles.findIndex((o) => o.revealed && o.cards.length > 1);
    const [top, under] = me().oracles[i].cards;
    const discard = { type: 'discardOracle', player: 0, card: top } as const;

    // Not once it has POWER on it (Reset takes the POWER back).
    s = applyAction(s, { type: 'distribute', player: 0, oracle: i });
    expect(validate(s, discard)).toBe('It has POWER on it');
    s = applyAction(s, { type: 'resetDistribution', player: 0 });
    // POWER moved onto another oracle doesn't stop it.
    const other = me().oracles.findIndex((o, k) => k !== i && o.revealed && o.cards.length > 0);
    if (other >= 0) s = applyAction(s, { type: 'distribute', player: 0, oracle: other });
    expect(legalActions(s, 0)).toContainEqual(discard);

    s = applyAction(s, discard);
    expect(me().godsDiscard).toContain(top);
    expect(me().oracles[i].cards[0]).toBe(under);
    expect(me().oracles[i].revealed).toBe(false); // the next card waits for the next reveal

    // Only once a turn.
    const j = me().oracles.findIndex((o) => o.revealed);
    if (j >= 0) expect(validate(s, { type: 'discardOracle', player: 0, card: me().oracles[j].cards[0] })).toBe('Only one oracle discard per turn');
  });

  it('the oracle discard needs a card with no POWER on it', () => {
    const s = startedGame();
    const o = s.players[0].oracles.find((x) => x.revealed)!;
    s.cards[o.cards[0]].power = 1;
    expect(validate(s, { type: 'discardOracle', player: 0, card: o.cards[0] })).toBe('It has POWER on it');
  });

  it('brings in cards with enough POWER; others wait face-up and keep it', () => {
    let s = startedGame();
    const me = s.players[0];
    me.oracles = [
      { cards: [put(s, 0, 't-warrior', 2, 'hand')], revealed: true }, // cost 2: enters
      { cards: [put(s, 0, 't-god', 1, 'hand')], revealed: true }, // cost 4: waits
      { cards: [put(s, 0, 't-hero', 3, 'hand')], revealed: true }, // greek in norse: foreign
      { cards: [put(s, 0, 't-shrine', 2, 'hand')], revealed: true }, // resource
    ];
    me.hand = me.hand.filter((id) => !id.startsWith('x'));
    const [warrior, god, hero, shrine] = me.oracles.map((o) => o.cards[0]);
    s.oracleStep!.placed = [0, 0, 0, 0];

    s = applyAction(s, { type: 'confirmDistribution', player: 0 });
    const p0 = s.players[0];
    expect(p0.pantheon).toEqual(expect.arrayContaining([warrior, hero, shrine]));
    expect(s.cards[warrior].power).toBe(2);
    expect(s.cards[hero].power).toBe(3 - CONFIG.foreignPenalty);
    expect(s.cards[shrine].power).toBe(0);
    expect(p0.oracles[1]).toEqual({ cards: [god], revealed: true });
    expect(s.cards[god].power).toBe(1);
  });

  it('a waiting card blocks new reveals in its oracle on later turns', () => {
    let s = startedGame();
    const waiting = put(s, 0, 't-god', 1, 'hand');
    s.players[0].hand.pop();
    s.players[0].oracles = [{ cards: [waiting, put(s, 0, 't-warrior', 0, 'hand')], revealed: true }];
    s.players[0].hand.pop();
    s.oracleStep!.placed = [0];
    s = applyAction(s, { type: 'confirmDistribution', player: 0 });
    s = applyAction(s, { type: 'confirmDistribution', player: 1 });
    // Fast-forward the turn: pass influence, assignment, confrontation.
    s = passBoth(passBoth(passBoth(s)));
    expect(s.turn).toBe(2);
    expect(s.active).toBe(1);
    s = applyAction(s, { type: 'confirmDistribution', player: 1 });
    expect(s.players[0].oracles[0].cards[0]).toBe(waiting);
    expect(s.oracleStep!.movesLeft).toBe(4);
  });
});

describe('influence', () => {
  it('meditate tires and gives +2 POWER', () => {
    let s = at('influence');
    const w = put(s, 0, 't-warrior', 1);
    s = applyAction(s, { type: 'meditate', player: 0, card: w });
    expect(s.cards[w]).toMatchObject({ tired: true, power: 1 + CONFIG.meditatePower });
    expect(s.priority).toBe(1);
  });

  it('equipment is paid with the character POWER and respects slots and traits', () => {
    let s = at('influence');
    const god = put(s, 0, 't-god', 4);
    const warrior = put(s, 0, 't-warrior', 0);
    const summoner = put(s, 1, 't-summoner', 3);
    const sword = put(s, 0, 't-sword', 0, 'hand');
    const sword2 = put(s, 0, 't-sword', 0, 'hand');
    const crown = put(s, 0, 't-crown', 0, 'hand');
    const spirit = put(s, 0, 't-spirit', 0, 'hand');

    expect(validate(s, { type: 'equip', player: 0, card: crown, target: warrior })).toBe('Gods only');
    expect(validate(s, { type: 'equip', player: 0, card: spirit, target: god })).toBe('Only SUMMONERs carry summons');
    expect(validate(s, { type: 'equip', player: 0, card: sword, target: warrior })).toBe('Not enough POWER on the character');
    expect(validate(s, { type: 'equip', player: 0, card: sword, target: summoner })).not.toBeNull();

    s = applyAction(s, { type: 'equip', player: 0, card: sword, target: god });
    expect(s.cards[god].power).toBe(3);
    expect(s.cards[god].attachments).toEqual([sword]);
    expect(s.players[0].hand).not.toContain(sword);

    s = applyAction(s, { type: 'pass', player: 1 });
    expect(validate(s, { type: 'equip', player: 0, card: sword2, target: god })).toBe('Already carries a weapon');
    expect(validate(s, { type: 'equip', player: 0, card: crown, target: god })).toBeNull();
  });

  it('two passes in a row end the phase; an action in between resets the count', () => {
    let s = at('influence');
    const w = put(s, 1, 't-warrior', 1);
    s = run(s, { type: 'pass', player: 0 }, { type: 'meditate', player: 1, card: w }, { type: 'pass', player: 0 });
    expect(s.phase).toBe('influence');
    s = applyAction(s, { type: 'pass', player: 1 });
    expect(s.phase).toBe('assignment');
  });
});

describe('assignment and battle', () => {
  it('assigned characters pay 1 POWER to reach the battlefield; tired ones cannot be assigned', () => {
    let s = at('assignment');
    const a = put(s, 0, 't-warrior', 2);
    const tired = put(s, 0, 't-god', 3);
    s.cards[tired].tired = true;
    const empty = put(s, 0, 't-hero', 0);
    expect(validate(s, { type: 'assign', player: 0, card: tired })).toBe('Tired characters cannot be assigned');
    expect(validate(s, { type: 'assign', player: 0, card: empty })).toBe('Characters need POWER to fight');
    s = run(s, { type: 'assign', player: 0, card: a }, { type: 'pass', player: 1 }, { type: 'pass', player: 0 });
    expect(s.phase).toBe('confrontation');
    expect(s.players[0].battlefield).toEqual([a]);
    expect(s.cards[a].power).toBe(1);
  });

  it('army STRENGTH skips 0-POWER fighters and halves tired ones', () => {
    const s = at('confrontation');
    put(s, 0, 't-god', 2, 'battlefield'); // 5
    put(s, 0, 't-warrior', 0, 'battlefield'); // 0 POWER: adds nothing
    const t = put(s, 0, 't-hero', 1, 'battlefield'); // tired: 4 → 2
    s.cards[t].tired = true;
    expect(armyAttack(s, 0)).toBe(7);
  });

  it('the loser loses the margin, with equipment counted', () => {
    let s = at('confrontation');
    const g = put(s, 0, 't-god', 2, 'battlefield');
    s.cards[g].attachments.push(put(s, 0, 't-sword', 0, 'hand'));
    s.players[0].hand.pop();
    put(s, 1, 't-warrior', 1, 'battlefield');
    const before = s.players[1].reserve;
    s = passBoth(s);
    expect(s.lastBattle).toMatchObject({ attack: [7, 3], winner: 0, margin: 4 });
    expect(s.players[1].reserve).toBe(before - 4);
  });

  it('a reserve stops at 0 and that player loses; both at 0 is a draw', () => {
    let s = at('confrontation');
    put(s, 0, 't-god', 2, 'battlefield');
    s.players[1].reserve = 2;
    s = passBoth(s);
    expect(s.players[1].reserve).toBe(0);
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe(0);

    let d = at('confrontation');
    d.players[0].reserve = 0;
    d.players[1].reserve = 0;
    d = passBoth(d);
    expect(d.winner).toBe('draw');
  });
});

describe('reorganization', () => {
  it('returns fighters, readies, trims POWER, draws 1 and swaps the active player', () => {
    let s = at('confrontation');
    const f = put(s, 0, 't-warrior', 6, 'battlefield');
    s.cards[f].tired = true;
    const hand = [s.players[0].hand.length, s.players[1].hand.length];
    const firstActive = s.active;
    s = passBoth(s);
    expect(s.players[0].pantheon).toContain(f);
    expect(s.cards[f]).toMatchObject({ tired: false, power: 3 });
    expect([s.players[0].hand.length, s.players[1].hand.length]).toEqual([hand[0] + 1, hand[1] + 1]);
    expect(s.active).not.toBe(firstActive);
    expect(s.turn).toBe(2);
    expect(s.phase).toBe('oracle');
  });

  it('removes empty oracles', () => {
    let s = at('confrontation');
    s.players[0].oracles[2].cards = [];
    s.players[0].oracles[2].revealed = false;
    s = passBoth(s);
    expect(s.players[0].oracles).toHaveLength(3);
  });

  it('30 POWER in the reserve wins (GOD OF GODS), unless reserves are tied', () => {
    let s = at('confrontation');
    s.players[1].reserve = 31;
    s = passBoth(s);
    expect(s.winner).toBe(1);

    let t = at('confrontation');
    t.players[0].reserve = 30;
    t.players[1].reserve = 30;
    t = passBoth(t);
    expect(t.winner).toBeNull();
  });
});

describe('rules', () => {
  it('only the acting player can act, and the input state is never changed', () => {
    const s = startedGame();
    expect(validate(s, { type: 'confirmDistribution', player: 1 })).toBe('Not your turn to act');
    const copy = JSON.parse(JSON.stringify(s));
    applyAction(s, { type: 'confirmDistribution', player: 0 });
    expect(s).toEqual(copy);
    expect(() => applyAction(s, { type: 'pass', player: 0 })).toThrow('Cannot pass now');
  });

  it('legalActions only returns valid actions', () => {
    const s = startedGame();
    const actions = legalActions(s, 0);
    expect(actions.length).toBeGreaterThan(0);
    for (const a of actions) expect(validate(s, a)).toBeNull();
    expect(legalActions(s, 1)).toEqual([]);
  });
});

describe('deck building', () => {
  const fill = (ids: string[], n: number) => Array.from({ length: n }, (_, i) => ids[i % ids.length]);

  it('flags deck sizes and copy limits', () => {
    const errors = validateDeck(
      { pantheon: 't-pan-norse', gods: fill(['t-warrior'], 3), design: fill(['t-sword', 't-rally'], 4) },
      TEST_CATALOG,
    );
    expect(errors).toEqual([
      'Gods deck must have 20 cards (has 3)',
      'Design deck must have 30 cards (has 4)',
      'Test Warrior: at most 2 copies (has 3)',
    ]);
  });

  it('rejects cards in the wrong deck', () => {
    const errors = validateDeck({ pantheon: 't-pan-norse', gods: ['t-sword'], design: ['t-god'] }, TEST_CATALOG);
    expect(errors).toEqual(
      expect.arrayContaining(["Test Sword can't go in the gods deck", "Test God can't go in the design deck"]),
    );
  });

  it('enforces mythology locks and consecutive ERAS', () => {
    const errors = validateDeck({ pantheon: 't-pan-greek', gods: [], design: ['t-hammer', 't-era3'] }, TEST_CATALOG);
    expect(errors).toEqual(
      expect.arrayContaining(['Test Hammer needs a norse pantheon', 'Cards must come from 2 consecutive ERAS']),
    );
  });
});
