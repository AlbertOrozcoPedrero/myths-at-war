import { CATALOG } from '../catalog';
import { DEFAULT_DECKS, toDeck } from '../decks';
import { applyAction, createGame } from '../../engine/index';
import type { GameState, PlayerId } from '../../engine/types';

function influence(): GameState {
  const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  s.phase = 'influence';
  s.turn = 2;
  s.active = 0;
  s.priority = 0;
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, power = 0, zone: 'pantheon' | 'battlefield' = 'pantheon') {
  const id = `m${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
const use = (s: GameState, card: string, ability = 0, player: PlayerId = 0) => applyAction(s, { type: 'useAbility', player, card, ability });
const pick = (s: GameState, card: string, player: PlayerId = 0) => applyAction(s, { type: 'choose', player, cards: [card] });

describe('Sumerian abilities', () => {
  it('Nammu: the opponent gets Nammu, you take one of their resources', () => {
    let s = influence();
    const nammu = put(s, 0, 'nammu');
    const theirs = put(s, 1, 'etemenanki');
    s = use(s, nammu);
    if (s.pending) s = pick(s, theirs);
    expect(s.players[0].pantheon).toContain(theirs);
    expect(s.players[1].pantheon).toContain(nammu);
    expect(s.players[0].pantheon).not.toContain(nammu);
  });

  it('Hanging Gardens: tires your character and gives it 4 POWER', () => {
    let s = influence();
    const gardens = put(s, 0, 'hanging_gardens_of_babylon');
    const c = put(s, 0, 'marduk', 1);
    s = use(s, gardens);
    if (s.pending) s = pick(s, c);
    expect(s.cards[c].tired).toBe(true);
    expect(s.cards[c].power).toBe(5);
  });
});
