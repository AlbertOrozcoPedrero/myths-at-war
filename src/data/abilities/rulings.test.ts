import { CATALOG } from '../catalog';
import { DEFAULT_DECKS, toDeck } from '../decks';
import { applyAction, createGame, validate } from '../../engine/index';
import type { Action, GameState, PlayerId } from '../../engine/types';

// The owner's rulings of 2026-12-05 (docs/game-mechanics.md, "ERA II card readings").
const defs = Object.values(CATALOG).filter((d) => !d.unplayable);
const MORTAL = defs.find((d) => d.kind === 'character' && !d.traits.some((t) => t === 'GOD' || t === 'GODDESS') && !(d.effects ?? []).some(Boolean))!.id;
/** A character with two INFLUENCE abilities and nothing else. */
const TWO = defs.find((d) => d.kind === 'character' && (d.effects ?? []).length === 2 && (d.effects ?? []).every((e) => e && e.timing === 'influence'))!;

function game(): GameState {
  const s = createGame({ seed: 3, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  Object.assign(s, { phase: 'influence', turnStep: 'influence', turn: 3, active: 0, priority: 0, oracleStep: null });
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, zone: 'pantheon' | 'hand', power = 3) {
  const id = `r${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
const play = (s: GameState, card: string): GameState => {
  const action: Action = { type: 'playCard', player: 0, card };
  expect(validate(s, action)).toBeNull();
  return applyAction(s, action);
};

describe('owner rulings', () => {
  it('Wicker Man cancels one ability: with two, the player picks which', () => {
    let s = game();
    const target = put(s, 1, TWO.id, 'pantheon');
    s = play(s, put(s, 0, 'wicker_man', 'hand', 0));
    s = applyAction(s, { type: 'choose', player: 0, cards: [target] });
    expect(s.pending?.labels).toHaveLength(2);
    s = applyAction(s, { type: 'chooseOption', player: 0, option: 1 });
    expect(s.silenced).toContainEqual({ card: target, index: 1, permanent: false });
    s.priority = 1;
    expect(validate(s, { type: 'useAbility', player: 1, card: target, ability: 1 })).toBe('That ability is cancelled');
    expect(validate(s, { type: 'useAbility', player: 1, card: target, ability: 0 })).not.toBe('That ability is cancelled');
  });

  it('Call of the Zombie: no readying until next turn\'s Reorganization', () => {
    let s = game();
    const enemy = put(s, 1, MORTAL, 'pantheon');
    s.cards[enemy].tired = true;
    s = play(s, put(s, 0, 'call_of_the_zombie', 'hand', 0));
    if (s.pending) s = applyAction(s, { type: 'choose', player: 0, cards: [enemy] });
    expect(s.cantReadyUntil?.[enemy]).toBe(s.turn + 1);
  });

  it('Djakou: a player who can\'t pay the extra cost can\'t target its carrier', () => {
    let s = game();
    const carrier = put(s, 1, TWO.id, 'pantheon');
    const other = put(s, 1, TWO.id, 'pantheon');
    s.rules.push({ owner: 1, rule: { kind: 'targetTax', amount: 1, card: carrier }, turn: s.turn, until: 'turn' });
    s.players[0].reserve = 0;
    s = play(s, put(s, 0, 'wicker_man', 'hand', 0));
    expect(s.pending?.options).toContain(other);
    expect(s.pending?.options).not.toContain(carrier);
  });
});
