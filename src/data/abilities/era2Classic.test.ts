import { CATALOG } from '../catalog';
import { DEFAULT_DECKS, toDeck } from '../decks';
import { applyAction, attackOf, createGame, hasTrait, maxPowerOf } from '../../engine/index';
import type { GameState, PlayerId } from '../../engine/types';

function game(phase: 'influence' | 'confrontation' = 'influence'): GameState {
  const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  s.phase = phase;
  s.turn = 2;
  s.active = 0;
  s.priority = 0;
  s.oracleStep = null;
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, power = 0, zone: 'pantheon' | 'hand' | 'battlefield' | 'godsDiscard' = 'pantheon') {
  const id = `t${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
function attach(s: GameState, carrier: string, defId: string) {
  const id = `t${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: s.cards[carrier].owner, power: 0, tired: false, attachments: [] };
  s.cards[carrier].attachments.push(id);
  return id;
}
const use = (s: GameState, card: string, ability = 0, player: PlayerId = 0) => applyAction(s, { type: 'useAbility', player, card, ability });
const pick = (s: GameState, card: string, player: PlayerId = 0) => applyAction(s, { type: 'choose', player, cards: [card] });
const option = (s: GameState, i: number, player: PlayerId) => applyAction(s, { type: 'chooseOption', player, option: i });

const WEAPON = Object.values(CATALOG).find((d) => d.kind === 'equipment' && d.slot === 'weapon' && !d.summon && d.attack >= 1 && !d.godsOnly)!.id;
const NORSE_MORTAL = Object.values(CATALOG).find((d) => d.kind === 'character' && d.mythology === 'norse' && !d.traits.some((t) => t === 'GOD' || t === 'GODDESS' || t === 'WARRIOR'))!.id;
const GREEK_MORTAL = Object.values(CATALOG).find((d) => d.kind === 'character' && d.mythology === 'greek' && !d.traits.includes('WARRIOR'))!.id;

describe('ERA II classic abilities', () => {
  it('Achilles doubles the STRENGTH of his weapon', () => {
    let s = game('confrontation');
    const achilles = put(s, 0, 'achilles', 3, 'battlefield');
    attach(s, achilles, WEAPON);
    const before = attackOf(s, achilles);
    const weaponAttack = CATALOG[WEAPON].kind === 'equipment' ? (CATALOG[WEAPON] as { attack: number }).attack : 0;
    s = use(s, achilles);
    expect(attackOf(s, achilles)).toBe(before + weaponAttack);
  });

  it('Brenna: WARRIOR for good on a Norse character, this turn otherwise', () => {
    let s = game();
    const brenna = put(s, 0, 'brenna', 3);
    const norse = put(s, 0, NORSE_MORTAL, 1);
    const greek = put(s, 0, GREEK_MORTAL, 1);
    s = pick(use(s, brenna), norse);
    expect(hasTrait(s, norse, 'WARRIOR')).toBe(true);
    expect(s.modifiers.find((m) => m.card === norse)?.permanent).toBe(true);
    s.priority = 0;
    s.used = {};
    s = pick(use(s, brenna), greek);
    expect(hasTrait(s, greek, 'WARRIOR')).toBe(true);
    expect(s.modifiers.find((m) => m.card === greek)?.permanent).toBeFalsy();
  });

  it("Izanami: the enemy's controller chooses between reserve and drain", () => {
    let s = game();
    const izanami = put(s, 0, 'izanami', 3);
    const enemy = put(s, 1, NORSE_MORTAL, 2);
    s = pick(use(s, izanami), enemy);
    expect(s.pending?.player).toBe(1);
    s = option(s, 1, 1);
    expect(s.cards[enemy].power).toBe(0);
  });

  it('Shoggoth trades 1 MAX POWER for 1 STRENGTH, for good', () => {
    let s = game();
    const shoggoth = put(s, 0, 'shoggoth', 1);
    const [mp, atk] = [maxPowerOf(s, shoggoth), attackOf(s, shoggoth)];
    s = use(s, shoggoth);
    expect(maxPowerOf(s, shoggoth)).toBe(mp - 1);
    expect(attackOf(s, shoggoth)).toBe(atk + 1);
    expect(s.modifiers.filter((m) => m.card === shoggoth).every((m) => m.permanent)).toBe(true);
  });

  it('Kasai brings your SAMURAI back from the discard to the battlefield', () => {
    let s = game('confrontation');
    const kasai = put(s, 0, 'kasai', 2, 'battlefield');
    const samurai = Object.values(CATALOG).find((d) => d.kind === 'character' && d.traits.includes('SAMURAI'))!.id;
    const dead = put(s, 0, samurai, 0, 'godsDiscard');
    s = use(s, kasai);
    if (s.pending) s = pick(s, dead);
    expect(s.players[0].battlefield).toContain(dead);
  });
});
