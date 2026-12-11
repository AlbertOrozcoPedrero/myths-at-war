import { CATALOG } from '../catalog';
import { DEFAULT_DECKS, toDeck } from '../decks';
import { applyAction, createGame, validate } from '../../engine/index';
import { attackOf, maxPowerOf } from '../../engine/selectors';
import type { GameState, PlayerId } from '../../engine/types';

// Celtic cards whose boards the busy-board test doesn't build.
const WEAPON = Object.values(CATALOG).find((d) => d.kind === 'equipment' && d.slot === 'weapon' && !d.summon && d.attack === 2 && !(d.effects ?? []).some(Boolean))!.id;

function game(phase: 'influence' | 'confrontation'): GameState {
  const s = createGame({ seed: 3, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  Object.assign(s, { phase, turn: 3, active: 0, priority: 0, oracleStep: null });
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, zone: 'pantheon' | 'battlefield' | 'hand', power = 3) {
  const id = `k${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
function attach(s: GameState, carrier: string, defId: string) {
  const id = `k${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: s.cards[carrier].owner, power: 0, tired: false, attachments: [] };
  s.cards[carrier].attachments.push(id);
  return id;
}
/** Uses an ability (or plays a design card), answering each choice with the given cards (or the first option). */
function run(s: GameState, card: string, answers: string[][], ability = 0): GameState {
  const action = s.players[0].hand.includes(card) ? ({ type: 'playCard', player: 0, card } as const) : ({ type: 'useAbility', player: 0, card, ability } as const);
  expect(validate(s, action)).toBeNull();
  s = applyAction(s, action);
  for (let i = 0; s.pending && i < 10; i++) {
    const p = s.pending;
    const cards = answers[i] ?? (p.options ? [p.options[0]] : null);
    s = cards ? applyAction(s, { type: 'choose', player: p.player, cards }) : applyAction(s, { type: 'chooseOption', player: p.player, option: 0 });
  }
  expect(s.pending).toBeNull();
  return s;
}

describe('celtic abilities', () => {
  it("Nuada doubles his weapon's STRENGTH", () => {
    let s = game('confrontation');
    const nuada = put(s, 0, 'nuada', 'battlefield');
    attach(s, nuada, WEAPON);
    const before = attackOf(s, nuada);
    s = run(s, nuada, []);
    expect(attackOf(s, nuada)).toBe(before + 2);
  });

  it('Mistletoe Rite: the summoner loses 1 MAX POWER for good, a god gains 1 STRENGTH for good', () => {
    let s = game('influence');
    const summoner = put(s, 0, 'cernunnos', 'pantheon'); // Cernunnos, GOD and SUMMONER
    const rite = attach(s, summoner, 'mistletoe_rite');
    const [max, atk] = [maxPowerOf(s, summoner), attackOf(s, summoner)];
    s = run(s, rite, [[summoner]]);
    expect(maxPowerOf(s, summoner)).toBe(max - 1);
    expect(attackOf(s, summoner)).toBe(atk + 1);
  });

  it('Druidic Counsel drains a summoner and gives the POWER back', () => {
    let s = game('confrontation');
    const summoner = put(s, 0, 'morrigan', 'battlefield', 4); // Morrigan
    const other = put(s, 0, 'lancelot', 'battlefield', 1); // Lancelot
    const card = put(s, 0, 'druidic_counsel', 'hand', 0);
    s = run(s, card, [[summoner], [summoner], [other], [other], [other], [other]]);
    expect(s.cards[summoner].power).toBe(0);
    expect(s.cards[other].power).toBe(5);
  });
});
