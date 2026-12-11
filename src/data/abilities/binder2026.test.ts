import { CATALOG } from '../catalog';
import { DEFAULT_DECKS, toDeck } from '../decks';
import { applyAction, createGame, validate } from '../../engine/index';
import { assignCost } from '../../engine/effects/engine';
import { attackOf, mythologyOf, traitsOf } from '../../engine/selectors';
import type { GameState, PlayerId } from '../../engine/types';

// The binder batch of 2026-12-10 and the rules it brought (docs/game-mechanics.md, "Binder batch of 2026-12-10").

function game(phase: 'influence' | 'confrontation'): GameState {
  const s = createGame({ seed: 5, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  Object.assign(s, { phase, turn: 3, active: 0, priority: 0, oracleStep: null });
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, zone: 'pantheon' | 'battlefield' | 'hand', power = 3) {
  const id = `b${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
function attach(s: GameState, carrier: string, defId: string) {
  const id = `b${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: s.cards[carrier].owner, power: 0, tired: false, attachments: [] };
  s.cards[carrier].attachments.push(id);
  return id;
}
/** Uses an ability or plays a card; each answer is a list of cards, or an option number (default: the first option). */
function run(s: GameState, card: string, answers: (string[] | number)[] = [], ability = 0): GameState {
  const player = s.priority;
  const action = s.players[player].hand.includes(card) ? ({ type: 'playCard', player, card } as const) : ({ type: 'useAbility', player, card, ability } as const);
  expect(validate(s, action)).toBeNull();
  s = applyAction(s, action);
  for (let i = 0; s.pending && i < 12; i++) {
    const p = s.pending;
    const a = answers[i];
    if (p.labels) s = applyAction(s, { type: 'chooseOption', player: p.player, option: typeof a === 'number' ? a : 0 });
    else s = applyAction(s, { type: 'choose', player: p.player, cards: Array.isArray(a) ? a : [p.options![0]] });
  }
  expect(s.pending).toBeNull();
  return s;
}
/** Both players pass until the confrontation resolves. */
function resolve(s: GameState): GameState {
  for (let i = 0; i < 4 && s.phase === 'confrontation' && !s.pending && s.lastBattle?.turn !== s.turn; i++) s = applyAction(s, { type: 'pass', player: s.priority });
  return s;
}
/** Clears both players' oracles and gives player 0 these face-down oracles. */
function oracles(s: GameState, ...piles: string[][]) {
  s.players[0].oracles = piles.map((cards) => ({ cards, revealed: false }));
  for (const pile of piles) for (const id of pile) s.cards[id] ??= { id, defId: 'odin', owner: 0, power: 0, tired: false, attachments: [] };
}

describe('binder batch of 2026-12-10', () => {
  it('The Creation of Man lets you pay a CONFRONTATION action from the reserve', () => {
    let s = game('influence');
    put(s, 0, 'the_creation_of_man', 'hand', 0);
    s = run(s, s.players[0].hand.at(-1)!);
    expect(s.players[0].pantheon.some((id) => s.cards[id].defId === 'the_creation_of_man')).toBe(true);
    Object.assign(s, { phase: 'confrontation', priority: 0 });
    const fighter = put(s, 0, 'thor', 'battlefield', 3);
    const offering = put(s, 0, 'the_warriors_offering', 'hand', 0); // cost 1
    const enemy = put(s, 1, 'loki', 'battlefield', 3);
    const reserve = s.players[0].reserve;
    s = run(s, offering, [1, [fighter], [enemy]]); // pay from the reserve
    expect(s.players[0].reserve).toBe(reserve - 1);
    expect(s.cards[fighter].power).toBe(3);
    expect(s.cards[enemy].tired).toBe(true);
  });

  it('Lahamu and Lahmu: two more actions each, passing is free', () => {
    let s = game('influence');
    const card = put(s, 0, 'lahamu_and_lahmu', 'hand', 0);
    for (const p of [0, 1] as PlayerId[]) for (let i = 0; i < 3; i++) put(s, p, 'thor', 'pantheon', 1);
    s = run(s, card);
    const meditate = (st: GameState, p: PlayerId) => st.players[p].pantheon.find((id) => !st.cards[id].tired && CATALOG[st.cards[id].defId].kind === 'character')!;
    s = applyAction(s, { type: 'meditate', player: 1, card: meditate(s, 1) });
    s = applyAction(s, { type: 'pass', player: 0 });
    s = applyAction(s, { type: 'meditate', player: 1, card: meditate(s, 1) });
    expect(validate(s, { type: 'meditate', player: 0, card: meditate(s, 0) })).toBeNull();
    s = applyAction(s, { type: 'meditate', player: 0, card: meditate(s, 0) });
    expect(validate(s, { type: 'meditate', player: 1, card: meditate(s, 1) })).toBe('No actions left this phase');
  });

  it("Rudra's Attack and Fomorian Tyranny reward whoever wins the confrontation", () => {
    let s = game('influence');
    put(s, 1, 'rudras_attack', 'hand', 0);
    put(s, 0, 'fomorian_tyranny', 'hand', 0);
    s = run(s, s.players[0].hand.at(-1)!); // Fomorian Tyranny, by player 0
    s = run(s, s.players[1].hand.at(-1)!); // Rudra's Attack, by player 1
    Object.assign(s, { phase: 'confrontation', priority: 0, passes: 0 });
    put(s, 0, 'thor', 'battlefield', 5);
    const [hand, mine, theirs] = [s.players[0].hand.length, s.players[0].reserve, s.players[1].reserve];
    s = resolve(s);
    expect(s.lastBattle?.winner).toBe(0);
    // The game moves on to the next turn (which draws and pays), so check the battle's own log line too.
    expect(s.log).toContain('P0 wins the confrontation, gains 2 POWER; P1 loses 2 POWER');
    expect(s.log).toContain('P0 wins the confrontation, draws 2');
    expect(s.players[0].hand.length).toBeGreaterThanOrEqual(hand + 2);
    expect(s.players[0].reserve).toBeGreaterThanOrEqual(mine + 2);
    expect(s.players[1].reserve).toBeLessThanOrEqual(theirs - 2);
  });

  it('Scroll of the Titans: reducing the margin stops at a tie', () => {
    let s = game('confrontation');
    const fighter = put(s, 0, 'thor', 'battlefield', 3);
    put(s, 1, 'thor', 'battlefield', 3);
    s.modifiers.push({ card: fighter, attack: 1 });
    const scroll = put(s, 1, 'scroll_of_the_titans', 'hand', 0);
    s.priority = 1;
    s = run(s, scroll, [[s.players[1].battlefield[0]], 1]);
    s = resolve(s);
    expect(s.lastBattle?.winner).toBeNull();
  });

  it("Pandora's Box deals your oracle cards into five oracles, but not while an oracle card has POWER", () => {
    let s = game('influence');
    oracles(s, ['o1', 'o2', 'o3'], ['o4', 'o5'], ['o6']);
    const box = put(s, 0, 'pandoras_box', 'hand', 0);
    s.players[0].oracles[0].revealed = true;
    s.cards.o1.power = 1;
    expect(validate(s, { type: 'playCard', player: 0, card: box })).toBe("Its condition isn't met");
    s.cards.o1.power = 0;
    s = run(s, box);
    expect(s.players[0].oracles).toHaveLength(5);
    expect(s.players[0].oracles.flatMap((o) => o.cards).sort()).toEqual(['o1', 'o2', 'o3', 'o4', 'o5', 'o6']);
    expect(s.players[0].oracles.every((o) => !o.revealed)).toBe(true);
  });

  it("Bhutas can't split an oracle while one of your oracle cards has POWER", () => {
    const s = game('influence');
    oracles(s, ['o1', 'o2'], ['o3']);
    s.players[0].oracles[1].revealed = true;
    s.cards.o3.power = 2;
    const bhutas = put(s, 0, 'bhutas', 'hand', 0);
    s.players[0].reserve = 10;
    expect(validate(s, { type: 'playCard', player: 0, card: bhutas })).toBe("Its condition isn't met");
  });

  it('Holi: your characters in play belong to your mythology', () => {
    let s = game('influence');
    const foreign = put(s, 0, 'anubis', 'pantheon'); // Anubis in a Norse deck
    expect(mythologyOf(s, foreign)).toBe('egyptian');
    s = run(s, put(s, 0, 'holi', 'hand', 0));
    expect(mythologyOf(s, foreign)).toBe(s.players[0].mythology);
  });

  it("Vanaras only works while the opponent has nobody on the battlefield", () => {
    let s = game('confrontation');
    const fighter = put(s, 0, 'thor', 'battlefield');
    const card = put(s, 0, 'vanaras', 'hand', 0);
    const enemy = put(s, 1, 'thor', 'battlefield');
    expect(validate(s, { type: 'playCard', player: 0, card })).toBe("Its condition isn't met");
    s.players[1].battlefield = s.players[1].battlefield.filter((x) => x !== enemy);
    const before = attackOf(s, fighter);
    s = run(s, card, [[fighter], [fighter]]);
    expect(attackOf(s, fighter)).toBe(before + 2);
  });

  it("Freya's Spell: the stolen character can't be destroyed", () => {
    let s = game('confrontation');
    put(s, 0, 'thor', 'battlefield');
    const enemy = put(s, 1, 'harald', 'battlefield', 0); // Harald, a mortal
    s = run(s, put(s, 0, 'freyas_spell', 'hand', 0), [[s.players[0].battlefield[0]], [enemy]]);
    expect(s.players[0].battlefield).toContain(enemy);
    // Annihilation (annihilation) destroys a drained mortal: not this one while it is under the spell.
    s.priority = 0;
    s = run(s, put(s, 0, 'annihilation', 'hand', 0), [[s.players[0].battlefield[0]], [enemy]]);
    expect(s.cards[enemy]).toBeDefined();
    expect(s.players[1].godsDiscard).not.toContain(enemy);
  });

  it('Return to the Origin: each player turns a fighting mortal into a face-up oracle, keeping its POWER', () => {
    let s = game('confrontation');
    const mine = put(s, 0, 'harald', 'battlefield', 3); // Harald, a mortal
    attach(s, mine, 'axe');
    const theirs = put(s, 1, 'groa', 'battlefield', 2); // Groa
    const before = [s.players[0].oracles.length, s.players[1].oracles.length];
    s = run(s, put(s, 0, 'return_to_the_origin', 'hand', 0), [[mine], [mine], [theirs]]);
    expect(s.players[0].oracles.length).toBe(before[0] + 1);
    expect(s.players[1].oracles.length).toBe(before[1] + 1);
    expect(s.players[0].oracles.at(-1)).toMatchObject({ cards: [mine], revealed: true });
    expect(s.cards[mine]).toMatchObject({ power: 2, attachments: [] }); // 3 minus the 1 it paid for the card
  });

  it('Sword of the Moon lowers its carrier\'s assignment cost', () => {
    let s = game('influence');
    const god = put(s, 0, 'odin', 'pantheon');
    const sword = attach(s, god, 'sword_of_the_moon');
    const cost = assignCost(s, god, 0);
    s = run(s, sword, [], 1);
    expect(assignCost(s, god, 0)).toBe(Math.max(0, cost - 1));
  });

  it('Yata no Kagami turns up to 3 POWER from your ready characters into reserve', () => {
    let s = game('influence');
    const god = put(s, 0, 'odin', 'pantheon', 2);
    const other = put(s, 0, 'thor', 'pantheon', 2);
    const mirror = attach(s, god, 'yata_no_kagami');
    const reserve = s.players[0].reserve;
    s = run(s, mirror, [3, [god], [god], [other]], 1);
    expect(s.cards[god].power + s.cards[other].power).toBe(1);
    expect(s.players[0].reserve).toBe(reserve + 3);
  });

  it("Lilith's Deception makes a resource's INFLUENCE ability a CONFRONTATION one for good", () => {
    let s = game('influence');
    const res = put(s, 1, 'tamil_nadu', 'pantheon', 0); // Tamil Nadu
    s = run(s, put(s, 0, 'liliths_deception', 'hand', 0), [[res]]);
    expect(s.permanentTimingSwaps).toContain(res);
  });

  it('Indra makes a character a GOD until end of turn', () => {
    let s = game('influence');
    const indra = put(s, 0, 'indra', 'pantheon');
    const mortal = put(s, 0, 'harald', 'pantheon');
    s = run(s, indra, [[mortal]]);
    expect(traitsOf(s, mortal)).toContain('GOD');
  });

  it("Narada can send the top of the opponent's design deck to the bottom", () => {
    let s = game('influence');
    const narada = put(s, 0, 'narada', 'pantheon');
    const top = s.players[1].designDeck[0];
    s = run(s, narada, [1, 1]);
    expect(s.players[1].designDeck.at(-1)).toBe(top);
  });

  it('Agastya puts the top 3 cards of a design deck back in the chosen order', () => {
    let s = game('influence');
    const agastya = put(s, 0, 'agastya', 'pantheon');
    const [a, b, c, d] = s.players[0].designDeck;
    s = run(s, agastya, [0, [c], [a]]);
    expect(s.players[0].designDeck.slice(0, 4)).toEqual([c, a, b, d]);
  });

  it('Durvasas destroys a PORTAL', () => {
    let s = game('influence');
    const durvasas = put(s, 0, 'durvasas', 'pantheon');
    s.priority = 1;
    s = run(s, put(s, 1, 'holi', 'hand', 0)); // the opponent's Holi
    s.priority = 0;
    const holi = s.players[1].pantheon.find((id) => s.cards[id].defId === 'holi')!;
    s = run(s, durvasas, [[holi]]);
    expect(s.players[1].pantheon).not.toContain(holi);
  });

  it('Tonatiuh gives +1 STRENGTH to your Aztec WARRIORS only', () => {
    let s = game('influence');
    const tonatiuh = put(s, 0, 'tonatiuh', 'pantheon');
    const huitzi = put(s, 0, 'huitzilopochtli', 'pantheon'); // Aztec GOD, WARRIOR
    const thor = put(s, 0, 'thor', 'pantheon'); // Norse WARRIOR
    const [h, t] = [attackOf(s, huitzi), attackOf(s, thor)];
    s = run(s, tonatiuh);
    expect(attackOf(s, huitzi)).toBe(h + 1);
    expect(attackOf(s, thor)).toBe(t);
  });

  it("Apop tires to cancel a character's ability", () => {
    let s = game('influence');
    const apop = put(s, 0, 'apop', 'pantheon');
    const indra = put(s, 1, 'indra', 'pantheon');
    s = run(s, apop, [[indra]]);
    expect(s.cards[apop].tired).toBe(true);
    s.priority = 1;
    expect(validate(s, { type: 'useAbility', player: 1, card: indra, ability: 0 })).not.toBeNull();
  });
});
