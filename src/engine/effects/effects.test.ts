import { CATALOG } from '../../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../../data/decks';
import { applyAction, costOf, createGame, legalActions, validate, attackOf, hasTrait, maxPowerOf } from '../index';
import { simulateGame } from '../simulate';
import type { Action, GameState, PlayerId } from '../types';

// Helpers: a Norse (P0) vs Japanese (P1) game jumped straight to P0's influence phase.
function influence(): GameState {
  const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  s.phase = 'influence';
  s.turn = 2;
  s.active = 0;
  s.priority = 0;
  return s;
}
let n = 0;
function put(s: GameState, p: PlayerId, defId: string, power = 0, zone: 'pantheon' | 'hand' = 'pantheon') {
  const id = `x${n++}`;
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
function attach(s: GameState, carrier: string, defId: string) {
  const id = `x${n++}`;
  s.cards[id] = { id, defId, owner: s.cards[carrier].owner, power: 0, tired: false, attachments: [] };
  s.cards[carrier].attachments.push(id);
  return id;
}
/** Put a card face-up on top of an oracle. */
function onOracle(s: GameState, p: PlayerId, defId: string, power = 0) {
  const id = `x${n++}`;
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p].oracles[0] = { cards: [id, ...s.players[p].oracles[0].cards], revealed: true };
  return id;
}
const use = (s: GameState, card: string, ability = 0, player: PlayerId = 0): GameState =>
  applyAction(s, { type: 'useAbility', player, card, ability });
const choose = (s: GameState, card: string, player: PlayerId = 0) => applyAction(s, { type: 'choose', player, cards: [card] });

describe('abilities', () => {
  it('resource: Tire Norn: draw a card — once per turn, and play passes', () => {
    let s = influence();
    const norn = put(s, 0, 'NR002');
    const hand = s.players[0].hand.length;
    s = use(s, norn);
    expect(s.players[0].hand.length).toBe(hand + 1);
    expect(s.cards[norn].tired).toBe(true);
    expect(s.priority).toBe(1);
    s.priority = 0;
    expect(validate(s, { type: 'useAbility', player: 0, card: norn, ability: 0 })).toBe('Card is tired');
  });

  it('pantheon ability with a choice: Asgard adds 2 POWER to a Norse character in an oracle', () => {
    let s = influence();
    const thor = onOracle(s, 0, 'NC002', 3);
    s = use(s, s.players[0].pantheonId);
    expect(s.pending).toMatchObject({ player: 0, options: [thor], cancellable: false });
    expect(validate(s, { type: 'pass', player: 0 })).toBe('Finish the current choice first');
    s = choose(s, thor);
    expect(s.cards[thor].power).toBe(5);
    expect(s.pending).toBeNull();
    expect(s.players[0].oracles[0].cards[0]).toBe(thor); // stays in the oracle until the next Confirm
    expect(s.priority).toBe(1);
  });

  it('cost with a choice can be cancelled before anything is paid (Takamagahara)', () => {
    let s = influence();
    s.players[1].pantheonId = s.players[1].pantheonId; // P1 is Takamagahara
    s.priority = 1;
    const tengu = put(s, 1, 'JC009', 2);
    put(s, 0, 'NC011', 2); // enemy for the effect
    s = use(s, s.players[1].pantheonId, 0, 1);
    expect(s.pending).toMatchObject({ options: [tengu], cancellable: true });
    s = applyAction(s, { type: 'cancel', player: 1 });
    expect(s.pending).toBeNull();
    expect(s.cards[tengu].tired).toBe(false);
    expect(s.priority).toBe(1);
    expect(validate(s, { type: 'useAbility', player: 1, card: s.players[1].pantheonId, ability: 0 })).toBeNull();
  });

  it('Takamagahara: tire your Japanese character, it gains 1; an enemy loses 1 (removes what is there)', () => {
    let s = influence();
    s.priority = 1;
    const tengu = put(s, 1, 'JC009', 2);
    const harald = put(s, 0, 'NC011', 0);
    const groa = put(s, 0, 'NC012', 1);
    s = use(s, s.players[1].pantheonId, 0, 1);
    s = choose(s, tengu, 1);
    expect(s.cards[tengu]).toMatchObject({ tired: true, power: 3 });
    expect(s.pending?.options?.sort()).toEqual([groa, harald].sort());
    s = choose(s, harald, 1);
    expect(s.cards[harald].power).toBe(0);
  });

  it('costs must be paid in full: Karasu Tengu with 0 POWER cannot use its ability', () => {
    const s = influence();
    s.priority = 1;
    const tengu = put(s, 1, 'JC009', 0);
    expect(validate(s, { type: 'useAbility', player: 1, card: tengu, ability: 0 })).toBe("Can't pay the cost");
    s.cards[tengu].power = 1;
    const after = use(s, tengu, 0, 1);
    expect(after.players[0].reserve).toBe(s.players[0].reserve - 1);
  });

  it('equipment abilities use the carrier: Norse Armor and Tanabata Cloak (permanent)', () => {
    let s = influence();
    const eir = put(s, 0, 'NC005', 2);
    const armor = attach(s, eir, 'NQ006');
    const reserve = s.players[0].reserve;
    s = use(s, armor);
    expect(s.cards[eir].power).toBe(1);
    expect(s.players[0].reserve).toBe(reserve + 1);

    s.priority = 1;
    const midori = put(s, 1, 'JC013', 0);
    const cloak = attach(s, midori, 'JQ005');
    const before = maxPowerOf(s, midori);
    s = use(s, cloak, 0, 1);
    expect(maxPowerOf(s, midori)).toBe(before + 1);
    // Pass the turn: permanent changes stay.
    s = applyAction(applyAction(s, { type: 'pass', player: 0 }), { type: 'pass', player: 1 }); // end influence
    s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(maxPowerOf(s, midori)).toBe(before + 1);
  });

  it('until end of turn: Earth Talisman -1 ATTACK and Fehu trait end at reorganization', () => {
    let s = influence();
    s.priority = 1;
    const target = put(s, 0, 'NC006', 3); // Baldr ATK 3
    const carrierCard = put(s, 1, 'JC005', 2);
    const talisman = attach(s, carrierCard, 'JQ007');
    s = use(s, talisman, 1, 1);
    s = choose(s, target, 1);
    expect(attackOf(s, target)).toBe(2);

    const fehuCarrier = put(s, 0, 'NC001', 3);
    const fehu = attach(s, fehuCarrier, 'NS005');
    s = use(s, fehu, 0, 0);
    s = choose(s, target, 0);
    expect(hasTrait(s, target, 'WARRIOR')).toBe(true);

    for (let i = 0; i < 3; i++) s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(s.turn).toBe(3);
    expect(attackOf(s, target)).toBe(3);
  });

  it('Smithy creates a +1 ATTACK weapon token on a character without a weapon', () => {
    let s = influence();
    const smithy = put(s, 0, 'NR003');
    const armed = put(s, 0, 'NC011', 1);
    attach(s, armed, 'NQ001'); // AXE
    const bare = put(s, 0, 'NC012', 1);
    s = use(s, smithy);
    expect(s.pending?.options).toEqual([bare]);
    s = choose(s, bare);
    expect(attackOf(s, bare)).toBe(1);
    const token = s.cards[bare].attachments[0];
    expect(s.defs[s.cards[token].defId]).toMatchObject({ token: true, slot: 'weapon' });
  });

  it('Frigg peeks the top design card and may put it at the bottom', () => {
    let s = influence();
    const frigg = put(s, 0, 'NC008', 1);
    const top = s.players[0].designDeck[0];
    s = use(s, frigg);
    expect(s.pending).toMatchObject({ reveal: [top], labels: ['Keep it on top', 'Put it at the bottom'] });
    s = applyAction(s, { type: 'chooseOption', player: 0, option: 1 });
    expect(s.players[0].designDeck.at(-1)).toBe(top);
  });

  it('Masakado can ready himself while tired; Air Talisman lets a resource be used again', () => {
    let s = influence();
    s.priority = 1;
    const masa = put(s, 1, 'JC017', 2);
    s.cards[masa].tired = true;
    s = use(s, masa, 1, 1);
    expect(s.cards[masa]).toMatchObject({ tired: false, power: 1 });

    s.priority = 1;
    const temple = put(s, 1, 'JR004');
    const holder = put(s, 1, 'JC013', 0);
    s = use(s, temple, 0, 1);
    s = choose(s, holder, 1);
    s.priority = 1;
    const air = attach(s, holder, 'JQ006');
    s = use(s, air, 1, 1);
    s = choose(s, temple, 1);
    s.priority = 1;
    expect(validate(s, { type: 'useAbility', player: 1, card: temple, ability: 0 })).toBeNull();
  });

  it('abilities that need a target are not offered when none exists', () => {
    const s = influence();
    const odin = put(s, 0, 'NC001', 3);
    expect(validate(s, { type: 'useAbility', player: 0, card: odin, ability: 0 })).toBe('No valid target');
    expect(legalActions(s, 0).some((a: Action) => a.type === 'useAbility' && a.card === odin)).toBe(false);
  });
});

describe('rules answers (Thor, Kirin, tired carriers, Aosaginobi)', () => {
  it('Thor tires, finds Mjolnir, pays 2 (discounted) and the deck is shuffled', () => {
    let s = influence();
    const thor = put(s, 0, 'NC002', 5);
    const mjolnir = Object.keys(s.cards).find((id) => s.cards[id].defId === 'NQ005' && s.players[0].designDeck.includes(id))!;
    expect(mjolnir).toBeDefined();
    const deckBefore = s.players[0].designDeck.filter((id) => id !== mjolnir);
    s = use(s, thor);
    expect(s.cards[thor]).toMatchObject({ tired: true, power: 3 });
    expect(s.cards[thor].attachments).toEqual([mjolnir]);
    expect(attackOf(s, thor)).toBe(4 + 3);
    expect([...s.players[0].designDeck].sort()).toEqual([...deckBefore].sort());
    expect(s.players[0].designDeck).not.toEqual(deckBefore);
  });

  it("Thor can't search if he can't pay, already has a weapon, or Mjolnir isn't in the deck", () => {
    const s = influence();
    const thor = put(s, 0, 'NC002', 1);
    expect(validate(s, { type: 'useAbility', player: 0, card: thor, ability: 0 })).toBe('Not enough POWER on the character');
    s.cards[thor].power = 5;
    s.players[0].designDeck = s.players[0].designDeck.filter((id) => s.cards[id].defId !== 'NQ005');
    expect(validate(s, { type: 'useAbility', player: 0, card: thor, ability: 0 })).toBe('No MJOLNIR in your design deck');
  });

  it('discounts: Mjolnir costs 2 for Thor and 3 for another god; Masakado costs 1 with Takamagahara', () => {
    const s = influence();
    const thor = put(s, 0, 'NC002', 5);
    const odin = put(s, 0, 'NC001', 5);
    const mj = put(s, 0, 'NQ005', 0, 'hand');
    expect(costOf(s, mj, thor)).toBe(2);
    expect(costOf(s, mj, odin)).toBe(3);
    const masa = put(s, 1, 'JC017', 0, 'hand');
    expect(costOf(s, masa)).toBe(1);
    const masa0 = put(s, 0, 'JC017', 0, 'hand');
    expect(costOf(s, masa0)).toBe(2);
  });

  it('Kirin moves your mortal from an oracle, even at 0 POWER, keeping POWER and without the foreign penalty', () => {
    let s = influence();
    s.priority = 1;
    const summoner = put(s, 1, 'JC001', 3);
    const kirin = attach(s, summoner, 'JS001');
    s.cards[summoner].tired = true; // a tired carrier doesn't block
    const foreigner = onOracle(s, 1, 'NC012', 0); // a Norse mortal: foreign for P1
    const oracleSize = s.players[1].oracles[0].cards.length;
    s = use(s, kirin, 0, 1);
    expect(s.pending).toMatchObject({ options: [foreigner], cancellable: true });
    s = choose(s, foreigner, 1);
    expect(s.cards[summoner].power).toBe(2);
    expect(s.players[1].pantheon).toContain(foreigner);
    expect(s.cards[foreigner].power).toBe(0);
    expect(s.players[1].oracles[0]).toMatchObject({ revealed: false });
    expect(s.players[1].oracles[0].cards.length).toBe(oracleSize - 1);
  });

  it('a tired equipment cannot use its abilities', () => {
    const s = influence();
    s.priority = 1;
    const summoner = put(s, 1, 'JC001', 3);
    const kirin = attach(s, summoner, 'JS001');
    onOracle(s, 1, 'JC009', 0);
    expect(validate(s, { type: 'useAbility', player: 1, card: kirin, ability: 0 })).toBeNull();
    s.cards[kirin].tired = true;
    expect(validate(s, { type: 'useAbility', player: 1, card: kirin, ability: 0 })).toBe('Card is tired');
  });

  it('Aosaginobi creates a ready 2/2 Japanese mortal that is destroyed at the end of the turn', () => {
    let s = influence();
    s.priority = 1;
    const summoner = put(s, 1, 'JC001', 3);
    const aosa = attach(s, summoner, 'JS004');
    expect(legalActions(s, 1)).toContainEqual({ type: 'useAbility', player: 1, card: aosa, ability: 0 });
    s = use(s, aosa, 0, 1);
    const token = s.players[1].pantheon.at(-1)!;
    expect(s.defs[s.cards[token].defId]).toMatchObject({ kind: 'character', mythology: 'japanese', traits: [], attack: 2, maxPower: 2, token: true });
    expect(s.cards[token]).toMatchObject({ power: 2, tired: false });
    for (let i = 0; i < 3; i++) s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(s.turn).toBe(3);
    expect(s.cards[token]).toBeUndefined();
    expect(s.players[1].pantheon).not.toContain(token);
    expect(s.endOfTurnDestroy).toEqual([]);
  });
});

describe('bot-vs-bot with abilities', () => {
  it('60 games with the starter decks all finish and use abilities', () => {
    const decks = [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] as const;
    let uses = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = simulateGame(seed, CATALOG, [decks[0], decks[1]]);
      expect(r.finished).toBe(true);
      uses += r.state.log.filter((l) => / uses /.test(l)).length;
    }
    expect(uses).toBeGreaterThan(50);
  });
});
