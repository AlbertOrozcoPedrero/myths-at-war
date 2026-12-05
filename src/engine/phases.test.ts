import { applyAction, createGame } from './index';
import type { Action, GameState, PlayerId } from './index';
import { DEFAULT_TURN, movePhase } from './phases';
import { TEST_CATALOG, testDeck } from './testCards';

// The turn: Distribution, Influence, Confrontation (Assignment first), Reorganization, then the End of turn.
// Cards can move phases (World Renewal, Samsara, Ganesha); the End of turn always stays last.

describe('moving phases', () => {
  it('World Renewal: Confrontation (with Assignment) before Influence', () => {
    expect(movePhase(DEFAULT_TURN, 'confrontation', { before: 'influence' }, 'oracle')).toEqual(['oracle', 'assignment', 'confrontation', 'influence', 'reorganization']);
  });
  it('Samsara: Reorganization before Confrontation means before Assignment too', () => {
    expect(movePhase(DEFAULT_TURN, 'reorganization', { before: 'confrontation' }, 'oracle')).toEqual(['oracle', 'influence', 'reorganization', 'assignment', 'confrontation']);
  });
  it('Ganesha: next turn Distribution comes after Confrontation', () => {
    expect(movePhase(DEFAULT_TURN, 'oracle', { after: 'confrontation' })).toEqual(['influence', 'assignment', 'confrontation', 'oracle', 'reorganization']);
  });
  it('a phase already played does not move, and nothing moves into the past', () => {
    expect(movePhase(DEFAULT_TURN, 'influence', { after: 'confrontation' }, 'assignment')).toBe(DEFAULT_TURN);
    expect(movePhase(DEFAULT_TURN, 'reorganization', { before: 'influence' }, 'assignment')).toBe(DEFAULT_TURN);
  });
});

const run = (s: GameState, ...actions: Action[]) => actions.reduce(applyAction, s);
const passBoth = (s: GameState) => run(s, { type: 'pass', player: s.priority }, { type: 'pass', player: s.priority === 0 ? 1 : 0 });

function influence(): GameState {
  const s = run(
    createGame({ seed: 1, catalog: TEST_CATALOG, decks: [testDeck('t-pan-norse'), testDeck('t-pan-greek')] }),
    { type: 'offer', player: 0, amount: 2 },
    { type: 'offer', player: 1, amount: 1 },
    { type: 'chooseFirst', player: 0, goFirst: true },
  );
  Object.assign(s, { phase: 'influence', turnStep: 'influence', oracleStep: null, priority: s.active, passes: 0 });
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, power: number) {
  const id = `ph${n++}`;
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p].pantheon.push(id);
  return id;
}

describe('the turn with Samsara', () => {
  it('reorganizes before Assignment, then the turn ends with the fighters still on the battlefield', () => {
    let s = influence();
    s.turnOrder = movePhase(DEFAULT_TURN, 'reorganization', { before: 'confrontation' }, 'influence');
    const tired = put(s, 0, 't-god', 4);
    s.cards[tired].tired = true;
    const turn = s.turn;
    const hand = s.players[0].hand.length;

    s = passBoth(s); // Influence ends: Reorganization readies everyone and both players draw.
    expect(s.reorganizations).toBe(1);
    expect(s.cards[tired].tired).toBe(false);
    expect(s.players[0].hand.length).toBe(hand + 1);
    expect(s.phase).toBe('assignment');
    expect(s.turn).toBe(turn);

    s = run(s, { type: 'assign', player: s.priority, card: tired });
    s = run(s, { type: 'pass', player: s.priority }, { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(s.players[0].battlefield).toContain(tired);
    s = passBoth(s); // Confrontation ends: the battle, then the End of turn (no second Reorganization).
    expect(s.turn).toBe(turn + 1);
    expect(s.reorganizations).toBe(1);
    expect(s.players[0].battlefield).toContain(tired);
    expect(s.turnOrder).toEqual(DEFAULT_TURN);
  });

  it('a normal turn reorganizes once, after the battle', () => {
    let s = influence();
    const turn = s.turn;
    s = passBoth(passBoth(passBoth(s)));
    expect(s.turn).toBe(turn + 1);
    expect(s.reorganizations).toBe(1);
  });
});
