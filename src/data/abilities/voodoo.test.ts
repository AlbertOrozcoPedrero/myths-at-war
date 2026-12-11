import { CATALOG } from '../catalog';
import { DEFAULT_DECKS, toDeck } from '../decks';
import { countersOn, putCounters } from '../../engine/effects/engine';
import { applyAction, createGame, validate } from '../../engine/index';
import type { GameState, PlayerId } from '../../engine/types';

// Voodoo cards that need voodoo counters or cards in an exile, which the busy-board test lacks.
const MORTAL = Object.values(CATALOG).find((d) => d.kind === 'character' && !d.traits.some((t) => t === 'GOD' || t === 'GODDESS') && !(d.effects ?? []).some(Boolean) && !d.unplayable)!.id;

function game(phase: 'influence' | 'confrontation'): GameState {
  const s = createGame({ seed: 3, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  Object.assign(s, { phase, turn: 3, active: 0, priority: 0, oracleStep: null });
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, zone: 'pantheon' | 'battlefield' | 'exile' | 'godsDiscard' | 'hand', power = 3) {
  const id = `v${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  (s.players[p][zone] ??= []).push(id);
  return id;
}
/** Uses an ability (or plays a design card) and answers each choice with the given cards, in order. */
function run(s: GameState, card: string, answers: string[][], ability = 0): GameState {
  const action = s.players[0].hand.includes(card) ? ({ type: 'playCard', player: 0, card } as const) : ({ type: 'useAbility', player: 0, card, ability } as const);
  expect(validate(s, action)).toBeNull();
  s = applyAction(s, action);
  for (const cards of answers) {
    expect(s.pending).not.toBeNull();
    s = applyAction(s, { type: 'choose', player: 0, cards });
  }
  expect(s.pending).toBeNull();
  return s;
}
const counters = (s: GameState, id: string) => s.cards[id].attachments.filter((a) => s.defs[s.cards[a].defId].name === 'VOODOO COUNTER');

describe('voodoo abilities', () => {
  it('Ghede: remove two voodoo counters from a character to destroy it', () => {
    let s = game('confrontation');
    const ghede = put(s, 0, 'ghede', 'battlefield');
    const enemy = put(s, 1, MORTAL, 'battlefield');
    putCounters(s, enemy, 3, 0);
    expect(validate(s, { type: 'useAbility', player: 0, card: ghede, ability: 0 })).toBeNull();
    s = run(s, ghede, [[enemy]]);
    expect(s.players[1].godsDiscard).toContain(enemy);
  });

  it('Ghede: not usable without a character carrying two counters', () => {
    const s = game('confrontation');
    const ghede = put(s, 0, 'ghede', 'battlefield');
    putCounters(s, put(s, 1, MORTAL, 'battlefield'), 1, 0);
    expect(validate(s, { type: 'useAbility', player: 0, card: ghede, ability: 0 })).not.toBeNull();
  });

  it('Agwe: remove a counter from a character in the pantheon and move it to the battlefield', () => {
    let s = game('influence');
    const agwe = put(s, 0, 'agwe', 'pantheon');
    const enemy = put(s, 1, MORTAL, 'pantheon');
    putCounters(s, enemy, 1, 0);
    s = run(s, agwe, [[enemy], counters(s, enemy)]);
    expect(s.players[1].battlefield).toContain(enemy);
    expect(countersOn(s, enemy)).toBe(0);
  });

  it('Joseph Danger: moves a counter from one character to another', () => {
    let s = game('influence');
    const joseph = put(s, 0, 'joseph_danger', 'pantheon');
    const a = put(s, 1, MORTAL, 'pantheon');
    const b = put(s, 1, MORTAL, 'pantheon');
    putCounters(s, a, 1, 0);
    s = run(s, joseph, [counters(s, a), [b]]);
    expect(countersOn(s, a)).toBe(0);
    expect(countersOn(s, b)).toBe(1);
  });

  it('Ogoun: remove any voodoo counter for +2 STRENGTH and 1 POWER', () => {
    let s = game('influence');
    const ogoun = put(s, 0, 'ogoun', 'pantheon', 1);
    const enemy = put(s, 1, MORTAL, 'pantheon');
    putCounters(s, enemy, 1, 0);
    s = run(s, ogoun, [counters(s, enemy)]);
    expect(countersOn(s, enemy)).toBe(0);
    expect(s.cards[ogoun].power).toBe(2);
  });

  it('Baron Samedi counts characters in your exile; Maman Brigitte brings one back', () => {
    let s = game('influence');
    const baron = put(s, 0, 'baron_samedi', 'pantheon');
    const exiled = put(s, 0, MORTAL, 'exile', 0);
    put(s, 0, MORTAL, 'exile', 0);
    const reserve = s.players[0].reserve;
    s = run(s, baron, []);
    expect(s.players[0].reserve).toBe(reserve + 2);

    s = game('confrontation');
    const maman = put(s, 0, 'maman_brigitte', 'battlefield');
    s.players[0].exile = [];
    const back = put(s, 0, MORTAL, 'exile', 0);
    s = run(s, maman, [[back]]);
    expect(s.players[0].pantheon).toContain(back);
    expect(exiled).toBeTruthy();
  });

  it('Jerez Hougan: a card from a discard pile goes to your exile', () => {
    let s = game('influence');
    const jerez = put(s, 0, 'jerez_hougan', 'pantheon');
    const dead = put(s, 1, MORTAL, 'godsDiscard', 0);
    s = run(s, jerez, [[dead]]);
    expect(s.players[0].exile).toContain(dead);
    expect(s.players[1].godsDiscard).not.toContain(dead);
  });

  it('Body Control: remove a counter from a character and use its ability', () => {
    let s = game('confrontation');
    const payer = put(s, 0, MORTAL, 'battlefield');
    const card = put(s, 0, 'body_control', 'hand', 0);
    const filomez = put(s, 1, 'filomez', 'battlefield');
    put(s, 1, MORTAL, 'battlefield');
    putCounters(s, filomez, 1, 0);
    const other = s.players[1].battlefield[1];
    s = run(s, card, [[payer], [filomez], counters(s, filomez), [other]]);
    expect(countersOn(s, filomez)).toBe(0);
    // Filomez's ability (-1 STRENGTH to an enemy) was used on P1's side.
    expect(s.log.some((l) => l.includes("uses FILOMEZ's ability"))).toBe(true);
  });

  it('Denial of Will: a character with 2 counters is tired at the end of INFLUENCE', () => {
    let s = game('influence');
    const card = put(s, 0, 'denial_of_will', 'hand', 0);
    const enemy = put(s, 1, MORTAL, 'pantheon');
    putCounters(s, enemy, 2, 0);
    s = run(s, card, [[enemy]]);
    expect(s.rules.some((r) => r.rule.kind === 'tireAtEndOfInfluence')).toBe(true);
  });
});
