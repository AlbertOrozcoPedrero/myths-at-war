import { CATALOG } from '../../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../../data/decks';
import { applyAction, createGame, legalActions } from '../index';
import { abilitySilenced, attackOf, costOf, hasStatic, traitsOf } from '../selectors';
import type { GameState, PlayerId } from '../types';
import { endOfTurnCleanup, putCounters } from './engine';

// The 16 cards that waited for new pieces of the effect language (2026-12-10).
function game(phase: 'influence' | 'confrontation' = 'influence'): GameState {
  const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  s.phase = phase;
  s.turn = 2;
  s.active = 0;
  s.priority = 0;
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, power = 0, zone: 'pantheon' | 'hand' | 'battlefield' | 'designDeck' = 'pantheon') {
  const id = `t${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  if (zone === 'designDeck') s.players[p].designDeck.unshift(id);
  else s.players[p][zone].push(id);
  if (zone === 'battlefield') s.fought.push(id);
  return id;
}
function attach(s: GameState, carrier: string, defId: string) {
  const id = `t${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: s.cards[carrier].owner, power: 0, tired: false, attachments: [] };
  s.cards[carrier].attachments.push(id);
  return id;
}
/** Makes a player's pantheon card this one. */
function pantheon(s: GameState, p: PlayerId, defId: string) {
  s.defs[defId] ??= CATALOG[defId];
  s.cards[s.players[p].pantheonId].defId = defId;
  s.players[p].pantheonCard = defId;
  return s.players[p].pantheonId;
}
const use = (s: GameState, card: string, ability = 0, player: PlayerId = 0) => applyAction(s, { type: 'useAbility', player, card, ability });
const play = (s: GameState, card: string, player: PlayerId = 0) => applyAction(s, { type: 'playCard', player, card });
const pick = (s: GameState, cards: string[], player: PlayerId = 0) => applyAction(s, { type: 'choose', player, cards });
const option = (s: GameState, i: number, player: PlayerId = 0) => applyAction(s, { type: 'chooseOption', player, option: i });
/** Both players pass (and confirm distribution, answer choices) until the next turn's INFLUENCE phase. */
function toNextInfluence(s: GameState): GameState {
  const turn = s.turn;
  for (let i = 0; i < 200 && !(s.phase === 'influence' && s.turn > turn); i++) {
    const acts = ([0, 1] as PlayerId[]).flatMap((p) => legalActions(s, p));
    const a = acts.find((x) => x.type === 'pass' || x.type === 'confirmDistribution') ?? acts[0];
    if (!a) throw new Error(`stuck in ${s.phase}`);
    s = applyAction(s, a);
  }
  return s;
}
describe('cards made playable: costs, POWER and meditation', () => {
  it('Nidavellir: every weapon and armour costs 1 less this turn, not just the first', () => {
    let s = game();
    const nid = pantheon(s, 0, 'nidavellir');
    const thor = put(s, 0, 'thor', 9);
    const w1 = put(s, 0, 'yari', 0, 'hand'); // Yari
    const armour = put(s, 0, 'yoroi', 0, 'hand'); // Yoroi
    const before = [costOf(s, w1, thor), costOf(s, armour, thor)];
    s = use(s, nid);
    expect([costOf(s, w1, thor), costOf(s, armour, thor)]).toEqual([before[0] - 1, before[1] - 1]);
    s.priority = 0;
    s = applyAction(s, { type: 'equip', player: 0, card: w1, target: thor });
    expect(s.cards[thor].power).toBe(9 - (before[0] - 1));
    expect(costOf(s, armour, thor)).toBe(before[1] - 1); // still discounted
  });

  it('Ritual Dagger: the next INFLUENCE action is paid from the character; then it is used up', () => {
    let s = game();
    const thor = put(s, 0, 'thor', 6);
    const dagger = attach(s, thor, 'ritual_dagger');
    const nid = pantheon(s, 0, 'nidavellir'); // costs nothing: an action that uses the dagger up
    s = use(s, dagger);
    const reserve = s.players[0].reserve;
    const weapon = put(s, 0, 'yari', 0, 'hand');
    const harald = put(s, 0, 'harald', 1);
    const cost = costOf(s, weapon, harald);
    s.priority = 0;
    s = applyAction(s, { type: 'equip', player: 0, card: weapon, target: harald });
    expect(s.cards[thor].power).toBe(6 - cost); // Thor paid
    expect(s.cards[harald].power).toBe(1);
    expect(s.players[0].reserve).toBe(reserve);
    // A second use: the next action that costs nothing uses it up.
    s.cards[dagger].tired = false;
    delete s.used[`${dagger}:0`];
    s.priority = 0;
    s = use(s, dagger);
    s.priority = 0;
    s = use(s, nid);
    expect(s.rules.some((r) => r.rule.kind === 'payNextFromCard')).toBe(true); // spent, gone at the next action
    const harald2 = put(s, 0, 'harald', 1);
    s.priority = 0;
    s = applyAction(s, { type: 'meditate', player: 0, card: harald2 });
    expect(s.rules.some((r) => r.rule.kind === 'payNextFromCard')).toBe(false);
  });

  it('Votive Axe: the chosen character can’t gain POWER this turn', () => {
    let s = game('confrontation');
    const thor = put(s, 0, 'thor', 3, 'battlefield');
    const axe = attach(s, thor, 'votive_axe');
    const enemy = put(s, 1, 'karasu_tengu', 1, 'battlefield');
    s = use(s, axe);
    s = pick(s, [enemy]);
    expect(s.rules).toContainEqual(expect.objectContaining({ rule: { kind: 'noGain', card: enemy } }));
    s.phase = 'influence';
    s.priority = 1;
    s.players[1].battlefield = s.players[1].battlefield.filter((x) => x !== enemy);
    s.players[1].pantheon.push(enemy);
    s = applyAction(s, { type: 'meditate', player: 1, card: enemy });
    expect(s.cards[enemy].power).toBe(1);
  });

  it('Etana and the Eagle: only the chosen character can’t meditate', () => {
    let s = game();
    const harald = put(s, 0, 'harald', 1);
    const etana = attach(s, harald, 'etana_and_the_eagle');
    const tengu = put(s, 1, 'karasu_tengu', 1);
    const other = put(s, 1, 'karasu_tengu', 1);
    s = use(s, etana);
    s = pick(s, [tengu]);
    expect(() => applyAction(s, { type: 'meditate', player: 1, card: tengu })).toThrow("can't meditate");
    s = applyAction(s, { type: 'meditate', player: 1, card: other });
    expect(s.cards[other].tired).toBe(true);
  });

  it('Loka: meditate in CONFRONTATION; GOD lasts until your next INFLUENCE phase', () => {
    let s = game('confrontation');
    const harald = put(s, 0, 'harald', 1);
    const fighter = put(s, 0, 'thor', 3, 'battlefield');
    expect(legalActions(s, 0).some((a) => a.type === 'meditate')).toBe(false);
    pantheon(s, 0, 'loka');
    expect(legalActions(s, 0)).toContainEqual({ type: 'meditate', player: 0, card: harald });
    // Characters on the battlefield meditate too.
    expect(legalActions(s, 0)).toContainEqual({ type: 'meditate', player: 0, card: fighter });
    const after = applyAction(s, { type: 'meditate', player: 0, card: fighter });
    expect(after.cards[fighter]).toMatchObject({ tired: true, power: 5 });

    s = game();
    const loka = pantheon(s, 0, 'loka');
    const mortal = put(s, 0, 'harald', 1);
    s = use(s, loka, 1);
    s = pick(s, [mortal]);
    expect(traitsOf(s, mortal)).toContain('GOD');
    endOfTurnCleanup(s);
    expect(traitsOf(s, mortal)).toContain('GOD');
    s = toNextInfluence(s);
    expect(traitsOf(s, mortal)).not.toContain('GOD');
  });

  it("Removing a pantheon's ability keeps its always-on ones (Loka, Underworld)", () => {
    let s = game();
    const loka = pantheon(s, 1, 'loka');
    const cthulhu = put(s, 0, 'cthulhu', 9);
    const mortal = put(s, 0, 'harald', 1);
    s = use(s, cthulhu);
    if (s.pending) s = pick(s, [mortal]);
    expect(hasStatic(s, loka, 'meditateInConfrontation')).toBe(true);
    expect(abilitySilenced(s, loka, 1)).toBe(true);

    s = game();
    const under = pantheon(s, 1, 'underworld');
    const cthulhu2 = put(s, 0, 'cthulhu', 9);
    const mortal2 = put(s, 0, 'harald', 1);
    s = use(s, cthulhu2);
    if (s.pending) s = pick(s, [mortal2]);
    expect(hasStatic(s, under, 'costDiscount')).toBe(true);
  });

  it("Removing a character's abilities keeps its always-on ones (Houou stays indestructible)", () => {
    let s = game();
    const houou = put(s, 1, 'houou', 3);
    const remover = put(s, 0, 'yog_sothoth', 9);
    const mortal = put(s, 0, 'harald', 1);
    s = use(s, remover);
    while (s.pending) s = pick(s, [s.pending.options!.includes(mortal) ? mortal : houou]);
    expect(abilitySilenced(s, houou, 1)).toBe(true);
    expect(hasStatic(s, houou, 'indestructible')).toBe(true);
  });
});

describe('cards made playable: the design deck', () => {
  it('Red Fort of Agra: draw one of the top two; the other stays on top', () => {
    let s = game();
    const fort = put(s, 0, 'red_fort_of_agra');
    const second = put(s, 0, 'ecstasy', 0, 'designDeck');
    const first = put(s, 0, 'king_of_death', 0, 'designDeck');
    s = use(s, fort);
    expect(s.pending?.options).toEqual([first, second]);
    s = pick(s, [second]);
    expect(s.players[0].hand).toContain(second);
    expect(s.players[0].designDeck[0]).toBe(first);
    expect(s.cards[fort].tired).toBe(true);
  });

  it('Maneki Neko: a PORTAL from the design deck into the hand', () => {
    let s = game();
    const cat = put(s, 0, 'maneki_neko', 0, 'hand');
    const portal = Object.values(CATALOG).find((d) => d.kind === 'action' && d.traits.includes('PORTAL'))!.id;
    const card = put(s, 0, portal, 0, 'designDeck');
    s.players[0].designDeck.push(s.players[0].designDeck.shift()!); // at the bottom
    const size = s.players[0].designDeck.length;
    s = play(s, cat);
    s = pick(s, [card]);
    expect(s.players[0].hand).toContain(card);
    expect(s.players[0].designDeck).toHaveLength(size - 1);
  });

  it('The Turtle’s Back: discards the top card only if it is of the named type', () => {
    let s = game();
    const turtle = put(s, 0, 'the_turtles_back', 0, 'hand');
    const action = put(s, 1, 'king_of_death', 0, 'designDeck');
    s = play(s, turtle);
    s = option(s, 1); // Equipment
    s = option(s, 1); // the opponent's deck
    s = option(s, 0); // Done
    expect(s.players[1].designDeck[0]).toBe(action);

    s.priority = 0;
    const again = put(s, 0, 'the_turtles_back', 0, 'hand');
    s = play(s, again);
    s = option(s, 0); // Action
    s = option(s, 1);
    s = option(s, 0);
    expect(s.players[1].designDiscard).toContain(action);
  });
});

describe('cards made playable: destroying, control and the battle', () => {
  it('Cloak of Light: its character can’t be destroyed', () => {
    let s = game();
    const thor = put(s, 0, 'thor', 3);
    attach(s, thor, 'cloak_of_light');
    const ecstasy = put(s, 0, 'ecstasy', 0, 'hand');
    s = play(s, ecstasy);
    s = pick(s, [thor]);
    expect(s.cards[thor].power).toBe(5);
    endOfTurnCleanup(s);
    expect(s.players[0].pantheon).toContain(thor);
  });

  it('Ecstasy: 2 POWER now, destroyed at the end of the turn', () => {
    let s = game();
    const thor = put(s, 0, 'thor', 3);
    const ecstasy = put(s, 0, 'ecstasy', 0, 'hand');
    s = play(s, ecstasy);
    s = pick(s, [thor]);
    expect(s.cards[thor].power).toBe(5);
    endOfTurnCleanup(s);
    expect(s.players[0].godsDiscard).toContain(thor);
  });

  it('Sale of the Soul: +2 STRENGTH and 2 POWER; destroyed at the end of the turn only if assigned', () => {
    let s = game();
    const thor = put(s, 0, 'thor', 3);
    const harald = put(s, 0, 'harald', 1);
    const attack = attackOf(s, thor);
    for (const [who, fights] of [
      [thor, true],
      [harald, false],
    ] as const) {
      const sale = put(s, 0, 'sale_of_the_soul');
      s.players[0].pantheon.pop();
      s.players[0].oracles[0] = { cards: [sale, ...s.players[0].oracles[0].cards], revealed: false };
      const reveal = put(s, 0, 'norn');
      s.defs.revealer = { ...CATALOG['norn'], id: 'revealer', effects: [{ timing: 'influence', costs: [], effects: [{ type: 'revealOracle', target: { choose: { zones: ['oracleHidden'], kinds: ['event'] }, prompt: 'Reveal' } }] }] };
      s.cards[reveal].defId = 'revealer';
      s.priority = 0;
      s = use(s, reveal);
      s = pick(s, [sale]);
      s = pick(s, [who]);
      if (fights) s.fought.push(who);
    }
    expect(attackOf(s, thor)).toBe(attack + 2);
    expect(s.cards[harald].power).toBe(3);
    endOfTurnCleanup(s);
    expect(s.players[0].godsDiscard).toContain(thor);
    expect(s.players[0].pantheon).toContain(harald);
  });

  it('Tower of Babel: +3 STRENGTH and DEMON; destroyed when it returns to the pantheon', () => {
    let s = game();
    const tower = put(s, 0, 'tower_of_babel');
    const thor = put(s, 0, 'thor', 5);
    const attack = attackOf(s, thor);
    s = use(s, tower);
    s = pick(s, [thor]);
    expect(attackOf(s, thor)).toBe(attack + 3);
    expect(traitsOf(s, thor)).toContain('DEMON');
    s.players[0].pantheon = s.players[0].pantheon.filter((x) => x !== thor);
    s.players[0].battlefield.push(thor);
    s.fought.push(thor);
    s.phase = 'confrontation';
    s.priority = 0;
    s.passes = 0;
    s = applyAction(s, { type: 'pass', player: 0 });
    s = applyAction(s, { type: 'pass', player: 1 });
    expect(s.players[0].godsDiscard).toContain(thor);
  });

  it('Bodily Weakness: -1 STRENGTH per voodoo counter', () => {
    let s = game('confrontation');
    put(s, 0, 'thor', 3, 'battlefield');
    const enemy = put(s, 1, 'thor', 3, 'battlefield');
    putCounters(s, enemy, 2, 0);
    const attack = attackOf(s, enemy);
    const card = put(s, 0, 'bodily_weakness', 0, 'hand');
    s = play(s, card);
    while (s.pending?.options?.includes(enemy) === false) s = pick(s, [s.pending.options[0]]);
    s = pick(s, [enemy]);
    expect(attackOf(s, enemy)).toBe(attack - 2);
  });

  it('Papa Legba’s House: takes a character with 4 counters for the confrontation, then gives it back', () => {
    let s = game('confrontation');
    const house = put(s, 0, 'papa_legbas_house');
    put(s, 0, 'harald', 1, 'battlefield');
    const enemy = put(s, 1, 'thor', 3, 'battlefield');
    putCounters(s, enemy, 4, 0);
    s = use(s, house);
    s = pick(s, [enemy]);
    expect(s.cards[enemy].attachments).toHaveLength(0);
    expect(s.players[0].battlefield).toContain(enemy);
    s = applyAction(s, { type: 'pass', player: 1 });
    s = applyAction(s, { type: 'pass', player: 0 });
    expect(s.lastBattle?.winner).toBe(0); // it fought for P0
    expect([...s.players[1].pantheon, ...s.players[1].battlefield]).toContain(enemy);
  });

  it('Brigid: winning the confrontation gains half the margin', () => {
    let s = game('confrontation');
    const brigid = put(s, 0, 'brigid', 4, 'battlefield');
    put(s, 0, 'thor', 5, 'battlefield');
    put(s, 1, 'harald', 1, 'battlefield');
    s = use(s, brigid);
    s = applyAction(s, { type: 'pass', player: 1 });
    s = applyAction(s, { type: 'pass', player: 0 });
    const half = Math.floor(s.lastBattle!.margin / 2);
    expect(half).toBeGreaterThan(0);
    expect(s.log.join('\n')).toContain(`P0 gains ${half} POWER`);
  });

  it('Laughter of the Woods: a pantheon character’s CONFRONTATION ability, as its own use', () => {
    let s = game('confrontation');
    s.defs.helper = { ...CATALOG['harald'], id: 'helper', effects: [{ timing: 'confrontation', costs: [], effects: [{ type: 'gainReserve', player: 'you', amount: 2 }] }] };
    const helper = put(s, 0, 'harald', 1);
    s.cards[helper].defId = 'helper';
    put(s, 0, 'thor', 3, 'battlefield');
    const reserve = s.players[0].reserve;
    const laugh = put(s, 0, 'laughter_of_the_woods', 0, 'hand');
    s = play(s, laugh);
    while (s.pending?.options && !s.pending.options.includes(helper)) s = pick(s, [s.pending.options[0]]);
    s = pick(s, [helper]);
    expect(s.players[0].reserve).toBe(reserve + 2);
    expect(s.used[`${helper}:0`]).toBe(1);
    // Its use is spent: a second Laughter finds nothing to borrow.
    s.priority = 0;
    const again = put(s, 0, 'laughter_of_the_woods', 0, 'hand');
    s = play(s, again);
    while (s.pending?.options) s = pick(s, [s.pending.options[0]]);
    expect(s.players[0].reserve).toBe(reserve + 2);
  });
});
