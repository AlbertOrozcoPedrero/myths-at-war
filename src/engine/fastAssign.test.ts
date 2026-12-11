import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { actingPlayers, applyAction, createGame, legalActions } from './index';
import type { GameState, PlayerId } from './types';

/** A fast-assign game moved to ASSIGNMENT with two ready characters with POWER for each player. */
function setup(): { s: GameState; mine: string[]; theirs: string[] } {
  const s = createGame({ seed: 7, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])], fastAssign: true });
  Object.assign(s, { phase: 'assignment', turn: 2, active: 0, priority: 0, passes: 0, pending: null, assigned: [], assignDone: [] });
  const add = (p: PlayerId, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const id = `fa-${p}-${i}`;
      s.cards[id] = { id, defId: 'NC002', owner: p, power: 3, tired: false, attachments: [] };
      s.defs.NC002 ??= CATALOG.NC002;
      s.players[p].pantheon.push(id);
      return id;
    });
  return { s, mine: add(0, 2), theirs: add(1, 2) };
}

describe('fast assign', () => {
  it('both act at once, assign several without passing priority, and the battle waits for both passes', () => {
    let { s, mine, theirs } = setup();
    expect(actingPlayers(s)).toEqual([0, 1]);
    s = applyAction(s, { type: 'assign', player: 1, card: theirs[0] });
    s = applyAction(s, { type: 'assign', player: 0, card: mine[0] });
    s = applyAction(s, { type: 'assign', player: 0, card: mine[1] });
    expect(s.phase).toBe('assignment');
    s = applyAction(s, { type: 'pass', player: 0 });
    // Player 0 is done; player 1 can still assign.
    expect(actingPlayers(s)).toEqual([1]);
    expect(legalActions(s, 0)).toEqual([]);
    s = applyAction(s, { type: 'assign', player: 1, card: theirs[1] });
    s = applyAction(s, { type: 'pass', player: 1 });
    expect(s.phase).not.toBe('assignment');
    expect(s.players[0].battlefield).toEqual(expect.arrayContaining(mine));
    expect(s.players[1].battlefield).toEqual(expect.arrayContaining(theirs));
  });
});
