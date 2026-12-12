import { CATALOG } from '../../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../../data/decks';
import { applyAction, costOf, createGame, equipProblem, legalActions, validate, attackOf, hasTrait, isGod, maxPowerOf, ownAttack, ownMaxPower } from '../index';
import { simulateGame } from '../simulate';
import { EASY } from '../testCards';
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
/** Games only carry their decks' definitions; tests may use any card. */
const def = (s: GameState, defId: string) => {
  s.defs[defId] ??= CATALOG[defId];
  return defId;
};
function put(s: GameState, p: PlayerId, defId: string, power = 0, zone: 'pantheon' | 'hand' | 'battlefield' = 'pantheon') {
  const id = `x${n++}`;
  s.cards[id] = { id, defId: def(s, defId), owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
function attach(s: GameState, carrier: string, defId: string) {
  const id = `x${n++}`;
  s.cards[id] = { id, defId: def(s, defId), owner: s.cards[carrier].owner, power: 0, tired: false, attachments: [] };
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
    const norn = put(s, 0, 'norn');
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
    const thor = onOracle(s, 0, 'thor', 3);
    s = use(s, s.players[0].pantheonId);
    expect(s.pending).toMatchObject({ player: 0, options: [thor], cancellable: true }); // it can be taken back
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
    const tengu = put(s, 1, 'karasu_tengu', 2);
    put(s, 0, 'harald', 2); // enemy for the effect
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
    const tengu = put(s, 1, 'karasu_tengu', 2);
    const harald = put(s, 0, 'harald', 0);
    const groa = put(s, 0, 'groa', 1);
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
    const tengu = put(s, 1, 'karasu_tengu', 0);
    expect(validate(s, { type: 'useAbility', player: 1, card: tengu, ability: 0 })).toBe("Can't pay the cost");
    s.cards[tengu].power = 1;
    const after = use(s, tengu, 0, 1);
    expect(after.players[0].reserve).toBe(s.players[0].reserve - 1);
  });

  it('equipment abilities use the carrier: Norse Armor and Tanabata Cloak (permanent)', () => {
    let s = influence();
    const eir = put(s, 0, 'eir', 2);
    const armor = attach(s, eir, 'norse_armor');
    const reserve = s.players[0].reserve;
    s = use(s, armor);
    expect(s.cards[eir].power).toBe(1);
    expect(s.players[0].reserve).toBe(reserve + 1);

    s.priority = 1;
    const midori = put(s, 1, 'midori', 0);
    const cloak = attach(s, midori, 'tanabata_cloak');
    const before = maxPowerOf(s, midori);
    s = use(s, cloak, 0, 1);
    expect(maxPowerOf(s, midori)).toBe(before + 1);
    // Pass the turn: permanent changes stay.
    s = applyAction(applyAction(s, { type: 'pass', player: 0 }), { type: 'pass', player: 1 }); // end influence
    s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(maxPowerOf(s, midori)).toBe(before + 1);
  });

  it('until end of turn: Earth Talisman -1 STRENGTH and Fehu trait end at reorganization', () => {
    let s = influence();
    s.priority = 1;
    const target = put(s, 0, 'baldr', 3); // Baldr STR 3
    const carrierCard = put(s, 1, 'ame_no_oshido_mimi', 2);
    const talisman = attach(s, carrierCard, 'earth_talisman');
    s = use(s, talisman, 1, 1);
    s = choose(s, target, 1);
    expect(attackOf(s, target)).toBe(2);

    const fehuCarrier = put(s, 0, 'odin', 3);
    const fehu = attach(s, fehuCarrier, 'fehu');
    s = use(s, fehu, 0, 0);
    s = choose(s, target, 0);
    expect(hasTrait(s, target, 'WARRIOR')).toBe(true);

    for (let i = 0; i < 3; i++) s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(s.turn).toBe(3);
    expect(attackOf(s, target)).toBe(3);
  });

  it('Smithy creates a +1 STRENGTH weapon token on a character without a weapon', () => {
    let s = influence();
    const smithy = put(s, 0, 'smithy');
    const armed = put(s, 0, 'harald', 1);
    attach(s, armed, 'axe'); // AXE
    const bare = put(s, 0, 'groa', 1);
    s = use(s, smithy);
    expect(s.pending?.options).toEqual([bare]);
    s = choose(s, bare);
    expect(attackOf(s, bare)).toBe(1);
    const token = s.cards[bare].attachments[0];
    expect(s.defs[s.cards[token].defId]).toMatchObject({ token: true, slot: 'weapon' });
  });

  it('Frigg peeks the top design card and may put it at the bottom', () => {
    let s = influence();
    const frigg = put(s, 0, 'frigg', 1);
    const top = s.players[0].designDeck[0];
    s = use(s, frigg);
    expect(s.pending).toMatchObject({ reveal: [top], labels: ['Keep it on top', 'Put it at the bottom'] });
    s = applyAction(s, { type: 'chooseOption', player: 0, option: 1 });
    expect(s.players[0].designDeck.at(-1)).toBe(top);
  });

  it('Masakado can ready himself while tired; Air Talisman lets a resource be used again', () => {
    let s = influence();
    s.priority = 1;
    const masa = put(s, 1, 'masakado', 2);
    s.cards[masa].tired = true;
    s = use(s, masa, 1, 1);
    expect(s.cards[masa]).toMatchObject({ tired: false, power: 1 });

    s.priority = 1;
    const temple = put(s, 1, 'tea_house');
    const holder = put(s, 1, 'midori', 0);
    s = use(s, temple, 0, 1);
    s = choose(s, holder, 1);
    s.priority = 1;
    const air = attach(s, holder, 'air_talisman');
    s = use(s, air, 1, 1);
    s = choose(s, temple, 1);
    s.priority = 1;
    expect(validate(s, { type: 'useAbility', player: 1, card: temple, ability: 0 })).toBeNull();
  });

  it('abilities that need a target are not offered when none exists', () => {
    const s = influence();
    const odin = put(s, 0, 'odin', 3);
    expect(validate(s, { type: 'useAbility', player: 0, card: odin, ability: 0 })).toBe('No valid target');
    expect(legalActions(s, 0).some((a: Action) => a.type === 'useAbility' && a.card === odin)).toBe(false);
  });
});

describe("a character's own numbers vs its equipment's", () => {
  it('equipment adds in battle and to the POWER cap, but comparisons use printed + effects only', () => {
    const s = influence();
    const baldr = put(s, 1, 'baldr', 3); // MAX POWER 6, STRENGTH 3
    attach(s, baldr, 'chimalli'); // Chimalli: +2 MAX POWER
    expect(ownMaxPower(s, baldr)).toBe(6);
    expect(maxPowerOf(s, baldr)).toBe(8);
    expect(ownAttack(s, baldr)).toBe(attackOf(s, baldr)); // Chimalli adds no STRENGTH
  });

  it("Huitzilopochtli's 100,000 then Death of the Firstborn: the copied MAX POWER counts, the summons' minus doesn't", () => {
    let s = influence();
    const coatlicue = put(s, 0, 'coatlicue', 5); // MAX POWER 9
    const copy = attach(s, coatlicue, 'huitzilopochtlis_100_000'); // its MAX POWER becomes an enemy's
    const firstborn = attach(s, coatlicue, 'death_of_the_firstborn'); // -1 MAX POWER
    attach(s, coatlicue, 'berkana'); // Berkana: -2 MAX POWER
    const eir = put(s, 1, 'eir', 2); // MAX POWER 6
    const baldr = put(s, 1, 'baldr', 3); // MAX POWER 6, +2 from Chimalli: 8 in all
    attach(s, baldr, 'chimalli');
    const ugallu = put(s, 1, 'ugallu', 2); // MAX POWER 4, +2 from Chimalli: 6 in all
    attach(s, ugallu, 'chimalli');

    s = choose(use(s, copy), eir);
    expect(ownMaxPower(s, coatlicue)).toBe(6);
    expect(maxPowerOf(s, coatlicue)).toBe(3); // 6 - 1 - 2

    s.priority = 0;
    s = choose(use(s, firstborn), coatlicue); // destroy it and Coatlicue
    expect(s.players[0].godsDiscard).toContain(coatlicue);
    expect(s.pending).toMatchObject({ player: 1 });
    expect([...s.pending!.options!].sort()).toEqual([baldr, eir].sort()); // 6 printed; Ugallu's 6 comes from equipment
  });
});

describe('rules answers (Thor, Kirin, tired carriers, Aosaginobi)', () => {
  it('Thor tires, finds Mjolnir, pays 2 (discounted) and the deck is shuffled', () => {
    let s = influence();
    const thor = put(s, 0, 'thor', 5);
    const mjolnir = Object.keys(s.cards).find((id) => s.cards[id].defId === 'mjolnir' && s.players[0].designDeck.includes(id))!;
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
    const thor = put(s, 0, 'thor', 1);
    expect(validate(s, { type: 'useAbility', player: 0, card: thor, ability: 0 })).toBe('Not enough POWER on the character');
    s.cards[thor].power = 5;
    s.players[0].designDeck = s.players[0].designDeck.filter((id) => s.cards[id].defId !== 'mjolnir');
    expect(validate(s, { type: 'useAbility', player: 0, card: thor, ability: 0 })).toBe('No MJOLNIR in your design deck');
  });

  it('discounts: Mjolnir costs 2 for Thor and 3 for another god; Masakado costs 1 with Takamagahara', () => {
    const s = influence();
    const thor = put(s, 0, 'thor', 5);
    const odin = put(s, 0, 'odin', 5);
    const mj = put(s, 0, 'mjolnir', 0, 'hand');
    expect(costOf(s, mj, thor)).toBe(2);
    expect(costOf(s, mj, odin)).toBe(3);
    const masa = put(s, 1, 'masakado', 0, 'hand');
    expect(costOf(s, masa)).toBe(1);
    const masa0 = put(s, 0, 'masakado', 0, 'hand');
    expect(costOf(s, masa0)).toBe(2);
  });

  it('Kirin moves your mortal from an oracle, even at 0 POWER, keeping POWER and without the foreign penalty', () => {
    let s = influence();
    s.priority = 1;
    const summoner = put(s, 1, 'amaterasu', 3);
    const kirin = attach(s, summoner, 'kirin');
    s.cards[summoner].tired = true; // a tired carrier doesn't block
    const foreigner = onOracle(s, 1, 'groa', 0); // a Norse mortal: foreign for P1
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
    const summoner = put(s, 1, 'amaterasu', 3);
    const kirin = attach(s, summoner, 'kirin');
    onOracle(s, 1, 'karasu_tengu', 0);
    expect(validate(s, { type: 'useAbility', player: 1, card: kirin, ability: 0 })).toBeNull();
    s.cards[kirin].tired = true;
    expect(validate(s, { type: 'useAbility', player: 1, card: kirin, ability: 0 })).toBe('Card is tired');
  });

  it('Aosaginobi creates a ready 2/2 Japanese mortal that is destroyed at the end of the turn', () => {
    let s = influence();
    s.priority = 1;
    const summoner = put(s, 1, 'amaterasu', 3);
    const aosa = attach(s, summoner, 'aosaginobi');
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

describe('action cards', () => {
  const confront = () => {
    const s = influence();
    s.phase = 'confrontation';
    return s;
  };
  const play = (s: GameState, card: string, player: PlayerId = 0) => applyAction(s, { type: 'playCard', player, card });

  it('INFLUENCE actions are paid from the reserve and go to the discard', () => {
    let s = influence();
    const peace = put(s, 0, 'enforced_peace', 0, 'hand');
    const enemy = put(s, 1, 'karasu_tengu', 2);
    s = play(s, peace);
    s = choose(s, enemy);
    expect(s.cards[enemy].power).toBe(1);
    expect(s.players[0].hand).not.toContain(peace);
    expect(s.players[0].designDiscard).toContain(peace);
    expect(s.priority).toBe(1);

    s.priority = 0;
    const prep = put(s, 0, 'preparation', 0, 'hand');
    s.players[0].reserve = 1;
    expect(validate(s, { type: 'playCard', player: 0, card: prep })).toBe("Can't pay the cost");
  });

  it('CONFRONTATION actions need a fighter, who pays and is "your character"', () => {
    let s = confront();
    const runic = put(s, 0, 'runic_power', 0, 'hand');
    expect(validate(s, { type: 'playCard', player: 0, card: runic })).toBe('You need a fighter to play it');
    const mortal = put(s, 0, 'harald', 2, 'battlefield');
    expect(validate(s, { type: 'playCard', player: 0, card: runic })).toBe("Can't pay the cost"); // Runic Power needs a god
    const baldr = put(s, 0, 'baldr', 2, 'battlefield');
    s = play(s, runic);
    expect(s.pending).toMatchObject({ options: [baldr], cancellable: true });
    s = choose(s, baldr);
    expect(s.cards[baldr].power).toBe(4);
    expect(s.cards[mortal].power).toBe(2);

    s.priority = 0;
    const healing = put(s, 0, 'mitsudomoe', 0, 'hand'); // Mitsudomoe, cost 1
    const enemy = put(s, 1, 'karasu_tengu', 1, 'battlefield');
    s = play(s, healing);
    s = choose(s, mortal);
    s = choose(s, enemy);
    expect(s.cards[mortal].power).toBe(2 - 1 + 2);
    expect(s.cards[enemy].power).toBe(0); // removes what is there
  });

  it('cancelling a card keeps it in the hand', () => {
    let s = confront();
    put(s, 0, 'harald', 2, 'battlefield');
    const adrenaline = put(s, 0, 'adrenaline', 0, 'hand');
    s = play(s, adrenaline);
    s = applyAction(s, { type: 'cancel', player: 0 });
    expect(s.players[0].hand).toContain(adrenaline);
    expect(s.priority).toBe(0);
  });

  it('a played card can be cancelled while choosing its targets, after paying (Mitsudomoe)', () => {
    let s = confront();
    const mine = put(s, 0, 'harald', 2, 'battlefield');
    const enemy = put(s, 1, 'karasu_tengu', 3, 'battlefield');
    const mitsudomoe = put(s, 0, 'mitsudomoe', 0, 'hand');
    const before = JSON.parse(JSON.stringify({ ...s, defs: undefined }));
    s = play(s, mitsudomoe);
    s = choose(s, mine); // pays 1 POWER, gains 2
    expect(s.pending).toMatchObject({ options: [enemy], cancellable: true });
    expect(s.cards[mine].power).toBe(3);
    s = applyAction(s, { type: 'cancel', player: 0 });
    expect(JSON.parse(JSON.stringify({ ...s, defs: undefined }))).toEqual(before); // exactly as before playing it
    expect(s.players[0].hand).toContain(mitsudomoe);
  });

  it('ENVIRONMENT costs can be split among fighters (Weakening Mist, cost 1; Namazu, cost 2)', () => {
    let s = confront();
    const a = put(s, 0, 'harald', 1, 'battlefield');
    const b = put(s, 0, 'odin', 3, 'battlefield'); // Odin, MAX 10
    const enemy = put(s, 1, 'karasu_tengu', 2, 'battlefield');
    const namazu = put(s, 0, 'namazu', 0, 'hand');
    s = play(s, namazu);
    expect(s.pending?.options?.sort()).toEqual([a, b].sort()); // 1st POWER
    s = choose(s, a);
    expect(s.pending?.options).toEqual([b]); // a has no POWER left to give
    s = choose(s, b);
    expect(s.pending?.options).toEqual([b]); // tire your god: Odin
    s = choose(s, b);
    expect(s.cards[a].power).toBe(0);
    expect(s.cards[b]).toMatchObject({ power: 2, tired: true });
    expect(s.cards[enemy].tired).toBe(true); // Karasu Tengu MAX < Odin MAX
    expect(s.cards[a].tired).toBe(true); // all characters, yours too
  });

  it('Reinforce the Lines is paid by the character that moves in', () => {
    let s = confront();
    put(s, 0, 'harald', 1, 'battlefield');
    const groa = put(s, 0, 'groa', 2);
    const card = put(s, 0, 'reinforce_the_lines', 0, 'hand');
    s = play(s, card);
    expect(s.pending?.options).toEqual([groa]);
    s = choose(s, groa);
    expect(s.players[0].battlefield).toContain(groa);
    expect(s.cards[groa].power).toBe(1);
  });

  it('Last Breath: +3 STRENGTH, destroyed after the battle', () => {
    let s = confront();
    const harald = put(s, 0, 'harald', 2, 'battlefield');
    const card = put(s, 0, 'last_breath', 0, 'hand');
    const before = attackOf(s, harald);
    s = play(s, card);
    s = choose(s, harald);
    expect(attackOf(s, harald)).toBe(before + 3);
    s = applyAction(s, { type: 'pass', player: 1 });
    s = applyAction(s, { type: 'pass', player: 0 });
    expect(s.players[0].godsDiscard).toContain(harald);
  });

  it('Obstacles: tire your god; a weaker enemy cannot be assigned this turn', () => {
    let s = influence();
    s.priority = 1;
    const god = put(s, 1, 'amaterasu', 3); // Amaterasu MAX 9
    const enemy = put(s, 0, 'harald', 2);
    const card = put(s, 1, 'obstacles', 0, 'hand');
    s = play(s, card, 1);
    s = choose(s, god, 1);
    s = choose(s, enemy, 1);
    s = applyAction(applyAction(s, { type: 'pass', player: 0 }), { type: 'pass', player: 1 });
    expect(s.phase).toBe('assignment');
    expect(validate(s, { type: 'assign', player: 0, card: enemy })).toBe("Can't be assigned this turn");
  });

  it('Time Leap makes you the active player now; next turn the roles swap', () => {
    let s = influence();
    s.priority = 1;
    const card = put(s, 1, 'time_leap', 0, 'hand');
    s = play(s, card, 1);
    expect(s.active).toBe(1);
    s = applyAction(applyAction(s, { type: 'pass', player: 0 }), { type: 'pass', player: 1 });
    expect(s.priority).toBe(1); // assignment starts with the active player
    for (let i = 0; i < 2; i++) s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(s.turn).toBe(3);
    expect(s.active).toBe(0);
  });

  it('Lost Luggage destroys an equipment on the battlefield (to its owner\'s design discard)', () => {
    let s = confront();
    put(s, 0, 'harald', 1, 'battlefield');
    const enemy = put(s, 1, 'karasu_tengu', 1, 'battlefield');
    const yoroi = attach(s, enemy, 'yoroi');
    const card = put(s, 0, 'lost_luggage', 0, 'hand');
    s = play(s, card);
    s = choose(s, s.pending!.options![0]); // payer
    s = choose(s, yoroi);
    expect(s.cards[enemy].attachments).toEqual([]);
    expect(s.players[1].designDiscard).toContain(yoroi);
  });
});

describe('events', () => {
  /** P0 about to reveal: the given event on top of oracle 0, face down. */
  function aboutToReveal(eventDef: string, extra?: (s: GameState) => void) {
    const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    const ev = `ev${n++}`;
    s.cards[ev] = { id: ev, defId: eventDef, owner: 0, power: 0, tired: false, attachments: [] };
    s.players[0].oracles[0].cards.unshift(ev);
    s.players[0].oracles.forEach((o) => (o.revealed = false));
    extra?.(s);
    let g = applyAction(s, { type: 'offer', player: 0, amount: 4 });
    g = applyAction(g, { type: 'offer', player: 1, amount: 1 });
    return { s: applyAction(g, { type: 'chooseFirst', player: 0, goFirst: true }), ev };
  }

  it('Hinamatsuri: gain 3 POWER right away, then it goes to the gods discard', () => {
    const { s, ev } = aboutToReveal('hinamatsuri');
    expect(s.players[0].reserve).toBe(18 + 1 + 3);
    expect(s.players[0].godsDiscard).toContain(ev);
    expect(s.players[0].oracles[0]).toMatchObject({ revealed: false });
    expect(s.phase).toBe('oracle');
  });

  it('Up Helly Aa: +1 STRENGTH to your warriors until end of turn', () => {
    let warrior = '';
    const { s } = aboutToReveal('up_helly_aa', (g) => {
      warrior = `w${n++}`;
      g.cards[warrior] = { id: warrior, defId: 'harald', owner: 0, power: 1, tired: false, attachments: [] };
      g.players[0].pantheon.push(warrior);
    });
    expect(attackOf(s, warrior)).toBe(attackOf({ ...s, modifiers: [] }, warrior) + 1);
  });

  it('Northern Lights waits for every oracle, then its owner picks a character in an oracle', () => {
    const { s, ev } = aboutToReveal('northern_lights');
    const revealedChars = s.players[0].oracles.filter((o) => o.revealed && s.defs[s.cards[o.cards[0]].defId].kind === 'character');
    expect(revealedChars.length).toBeGreaterThan(0); // this seed reveals characters
    if (revealedChars.length === 0) {
      expect(s.pending).toBeNull(); // nothing to target: it fizzles
      return;
    }
    expect(s.pending).toMatchObject({ player: 0, source: ev });
    expect(s.players[0].oracles.slice(1).every((o) => o.revealed || o.cards.length === 0)).toBe(true);
    const target = s.pending!.options![0];
    const after = choose(s, target);
    expect(after.cards[target].power).toBe(2);
    expect(after.players[0].godsDiscard).toContain(ev);
    expect(after.pending).toBeNull();
    expect(after.oracleStep?.player).toBe(0); // distribution goes on
  });
});

describe('CONFRONTATION abilities', () => {
  const confront = () => {
    const s = influence();
    s.phase = 'confrontation';
    return s;
  };

  it('characters use them only while fighting; resources from the pantheon', () => {
    let s = confront();
    const heimdall = put(s, 0, 'heimdall', 3);
    expect(validate(s, { type: 'useAbility', player: 0, card: heimdall, ability: 0 })).toBe('Only while fighting');
    s.players[0].pantheon.pop();
    s.players[0].battlefield.push(heimdall);
    const reserve = s.players[0].reserve;
    s = use(s, heimdall);
    expect(s.players[0].reserve).toBe(reserve + 3);
    expect(s.cards[heimdall].power).toBe(1);

    s.priority = 0;
    const monument = put(s, 0, 'monument');
    s = use(s, monument);
    expect(s.pending?.options).toEqual([heimdall]); // "your character" = a fighter
  });

  it('INFLUENCE abilities are not offered during the confrontation', () => {
    const s = confront();
    const thor = put(s, 0, 'thor', 5, 'battlefield');
    put(s, 1, 'karasu_tengu', 1, 'battlefield');
    const offered = legalActions(s, 0).filter((a) => a.type === 'useAbility' && a.card === thor);
    expect(offered).toEqual([{ type: 'useAbility', player: 0, card: thor, ability: 1 }]);
  });

  it('Sigrun destroys a drained mortal on the battlefield, yours included', () => {
    let s = confront();
    const sigrun = put(s, 0, 'sigrun', 2, 'battlefield');
    const mine = put(s, 0, 'harald', 0, 'battlefield');
    const theirs = put(s, 1, 'karasu_tengu', 0, 'battlefield');
    put(s, 1, 'midori', 1, 'battlefield'); // has POWER: not drained
    put(s, 1, 'amaterasu', 0, 'battlefield'); // a goddess: not a mortal
    s = use(s, sigrun);
    expect(s.pending?.options?.sort()).toEqual([mine, theirs].sort());
    s = choose(s, theirs);
    expect(s.players[1].godsDiscard).toContain(theirs);
    expect(s.players[1].battlefield).not.toContain(theirs);
  });

  it('Hachiman destroys one of your mortals to destroy an enemy mortal', () => {
    let s = confront();
    s.priority = 1;
    const hachiman = put(s, 1, 'hachiman', 3, 'battlefield');
    const mine = put(s, 1, 'karasu_tengu', 1, 'battlefield');
    const enemy = put(s, 0, 'harald', 2, 'battlefield');
    s = use(s, hachiman, 0, 1);
    expect(s.pending).toMatchObject({ options: [mine], cancellable: true });
    s = choose(s, mine, 1);
    s = choose(s, enemy, 1);
    expect(s.players[1].godsDiscard).toContain(mine);
    expect(s.players[0].godsDiscard).toContain(enemy);
  });

  it('Sleipnir brings a mortal back from the discard with 0 POWER; Eis sends an enemy back', () => {
    let s = confront();
    const rider = put(s, 0, 'harald', 2, 'battlefield');
    const sleipnir = attach(s, rider, 'sleipnir');
    const dead = `x${n++}`;
    s.cards[dead] = { id: dead, defId: 'groa', owner: 0, power: 3, tired: true, attachments: [] };
    s.players[0].godsDiscard.push(dead);
    s = use(s, sleipnir);
    s = choose(s, dead);
    expect(s.players[0].battlefield).toContain(dead);
    expect(s.cards[dead]).toMatchObject({ power: 0, tired: false });

    s.priority = 0;
    const eir = put(s, 0, 'eir', 2, 'battlefield');
    const eis = attach(s, eir, 'eis');
    const enemy = put(s, 1, 'karasu_tengu', 2, 'battlefield');
    s = use(s, eis);
    s = choose(s, enemy);
    expect(s.players[1].pantheon).toContain(enemy);
    expect(s.players[1].battlefield).not.toContain(enemy);
  });

  it('Susanoo can use his ability twice per turn; Water Talisman lets it go again', () => {
    let s = confront();
    s.priority = 1;
    const susanoo = put(s, 1, 'susanoo', 4, 'battlefield');
    const base = attackOf(s, susanoo);
    s = use(s, susanoo, 0, 1);
    s.priority = 1;
    s = use(s, susanoo, 0, 1);
    s.priority = 1;
    expect(attackOf(s, susanoo)).toBe(base + 2);
    expect(validate(s, { type: 'useAbility', player: 1, card: susanoo, ability: 0 })).toBe('Already used this turn');
    const talisman = attach(s, susanoo, 'water_talisman');
    s = use(s, talisman, 1, 1);
    s.priority = 1;
    expect(validate(s, { type: 'useAbility', player: 1, card: susanoo, ability: 0 })).toBeNull();
  });
});

describe('BATTLE actions', () => {
  /** Influence with fighters ready to go: P0 strong (Thor 4 STR), P1 weak. */
  function battle(mode: string, player: PlayerId) {
    let s = influence();
    const strong = put(s, 0, 'thor', 5);
    const weak = put(s, 1, 'karasu_tengu', 3);
    const bystander = put(s, 1, 'midori', 1); // stays in the pantheon
    const card = put(s, player, mode, 0, 'hand');
    s.priority = player;
    s = applyAction(s, { type: 'playCard', player, card });
    s = applyAction(s, { type: 'pass', player: s.priority });
    s = applyAction(s, { type: 'pass', player: s.priority });
    s = applyAction(s, { type: 'assign', player: s.priority, card: s.priority === 0 ? strong : weak });
    s = applyAction(s, { type: 'assign', player: s.priority, card: s.priority === 0 ? strong : weak });
    s = applyAction(s, { type: 'pass', player: s.priority });
    s = applyAction(s, { type: 'pass', player: s.priority });
    expect(s.phase).toBe('confrontation');
    s = applyAction(s, { type: 'pass', player: s.priority });
    s = applyAction(s, { type: 'pass', player: s.priority });
    return { s, strong, weak, bystander };
  }

  it('The Fall of Baldr: the winner destroys a loser\'s character in play with MAX POWER ≤ margin, no reserve loss', () => {
    const before = influence().players[1].reserve;
    const { s, bystander } = battle('the_fall_of_baldr', 0);
    expect(s.lastBattle).toMatchObject({ winner: 0 });
    const margin = s.lastBattle!.margin;
    expect(s.pending).toMatchObject({ player: 0 });
    expect(s.pending!.options!.every((id) => ownMaxPower(s, id) <= margin)).toBe(true);
    expect(s.pending!.options).toContain(bystander); // any in play, not only fighters
    const victim = s.pending!.options![0];
    const after = choose(s, victim);
    expect(after.players[1].godsDiscard).toContain(victim);
    expect(after.players[1].reserve).toBe(before);
    expect(after.turn).toBe(3);
  });

  it('it can backfire: when its player loses, the winner uses it', () => {
    const { s } = battle('the_fall_of_baldr', 1);
    expect(s.lastBattle).toMatchObject({ winner: 0 });
    expect(s.pending).toMatchObject({ player: 0 });
  });

  it('Butterfly and Warrior: the winner gains the margin instead', () => {
    const start = influence().players.map((p) => p.reserve);
    const { s } = battle('butterfly_and_warrior', 1);
    expect(s.lastBattle).toMatchObject({ winner: 0 });
    expect(s.players[0].reserve).toBe(start[0] + s.lastBattle!.margin);
    expect(s.players[1].reserve).toBe(start[1]);
    expect(s.battleMode).toBeNull(); // the rule ends with the turn
  });
});

describe('static abilities', () => {
  it('equipment grants traits: Silver Spear → ASHIGARU, Ambrosia → GOD', () => {
    const s = influence();
    const groa = put(s, 0, 'groa', 2);
    attach(s, groa, 'silver_spear');
    expect(hasTrait(s, groa, 'ASHIGARU')).toBe(true);
    attach(s, groa, 'ambrosia');
    expect(isGod(s, groa)).toBe(true);
  });

  it('auras: Inari gives your ASHIGARU +1 MAX POWER; The Order gives your gods -2', () => {
    const s = influence();
    const masa = put(s, 1, 'masakado', 1); // ASHIGARU
    const before = maxPowerOf(s, masa);
    put(s, 1, 'inari', 1); // Inari
    expect(maxPowerOf(s, masa)).toBe(before + 1);
    const enemy = put(s, 0, 'masakado', 1);
    expect(maxPowerOf(s, enemy)).toBe(before); // only your characters

    const odin = put(s, 0, 'odin', 3);
    const odinMax = maxPowerOf(s, odin);
    s.cards[s.players[0].pantheonId].defId = def(s, 'the_order');
    expect(maxPowerOf(s, odin)).toBe(odinMax - 2);
  });

  it('The Order: nothing adds POWER to your reserve', () => {
    let s = influence();
    s.cards[s.players[0].pantheonId].defId = def(s, 'the_order');
    const shrine = put(s, 0, 'rokstenen'); // Rokstenen: gain 1
    const before = s.players[0].reserve;
    s = use(s, shrine);
    expect(s.players[0].reserve).toBe(before);
  });

  it("Fenrir can't carry weapons; MAX POWER can't go below 0 (Howard counts +3 for summons)", () => {
    const s = influence();
    const fenrir = put(s, 0, 'fenrir', 5);
    const axe = put(s, 0, 'axe', 0, 'hand');
    expect(equipProblem(s, axe, fenrir)).toBe("Can't carry weapons");

    const howard = put(s, 0, 'howard', 5); // SUMMONER, MAX 1
    const aosa = put(s, 0, 'aosaginobi', 0, 'hand'); // -2 MAX POWER
    expect(equipProblem(s, aosa, howard)).toBeNull();
    const frigg = put(s, 0, 'frigg', 5); // SUMMONER, MAX 5
    const heavy = `x${n++}`;
    s.cards[heavy] = { id: heavy, defId: 'aosaginobi', owner: 0, power: 0, tired: false, attachments: [] };
    s.cards[frigg].attachments.push(heavy); // MAX 5 - 2 = 3
    expect(equipProblem(s, aosa, frigg)).toBeNull(); // 3 - 2 = 1 is fine
    s.cards[frigg].attachments.push(`x${n}`);
    s.cards[`x${n}`] = { id: `x${n++}`, defId: 'aosaginobi', owner: 0, power: 0, tired: false, attachments: [] }; // MAX 5 - 2 - 2 = 1
    expect(equipProblem(s, aosa, frigg)).toBe('MAX POWER would go below 0');
  });

  it('Houou cannot be destroyed; Dverger cannot be moved off the battlefield', () => {
    let s = influence();
    s.phase = 'confrontation';
    s.priority = 1;
    const houou = put(s, 0, 'houou', 0, 'battlefield');
    const hachiman = put(s, 1, 'hachiman', 3, 'battlefield');
    put(s, 1, 'karasu_tengu', 1, 'battlefield');
    s = use(s, hachiman, 0, 1);
    s = choose(s, s.pending!.options![0], 1);
    if (s.pending?.options?.includes(houou)) s = choose(s, houou, 1);
    expect(s.players[0].battlefield).toContain(houou);

    s.priority = 1;
    const dverger = put(s, 0, 'dverger', 2, 'battlefield');
    const kurami = put(s, 1, 'ame_no_mi_kurami', 3, 'battlefield');
    s = use(s, kurami, 0, 1);
    s = choose(s, dverger, 1);
    expect(s.players[0].battlefield).toContain(dverger);
  });

  it('Arvad has 0 STRENGTH when fighting alone', () => {
    const s = influence();
    const arvad = put(s, 0, 'arvad', 1, 'battlefield');
    expect(attackOf(s, arvad)).toBe(0);
    put(s, 0, 'harald', 1, 'battlefield');
    expect(attackOf(s, arvad)).toBeGreaterThan(0);
  });

  it('cost discounts: Underworld DEMONs -2; Market of Thebes weapons -1; Bow of Ithaca for HEROes', () => {
    const s = influence();
    s.cards[s.players[0].pantheonId].defId = def(s, 'underworld');
    const tengu = put(s, 0, 'karasu_tengu', 0, 'hand'); // DEMON, cost 3
    expect(costOf(s, tengu)).toBe(1);
    put(s, 0, 'market_of_thebes'); // Market of Thebes
    const axe = put(s, 0, 'axe', 0, 'hand');
    const carrier = put(s, 0, 'harald', 5);
    expect(costOf(s, axe, carrier)).toBe(s.defs.axe.kind === 'equipment' ? Math.max(0, (s.defs.axe as { cost: number }).cost - 1) : -1);
    const bow = put(s, 0, 'bow_of_ithaca', 0, 'hand');
    const pegasusRider = put(s, 0, 'groa', 5);
    attach(s, pegasusRider, 'pegasus'); // grants HERO
    expect(costOf(s, bow, pegasusRider)).toBe(costOf(s, bow, carrier) - 1);
  });

  it('Belenus: the opponent cannot remove his POWER', () => {
    let s = influence();
    s.priority = 1;
    const belenus = put(s, 0, 'belenus', 3);
    const tengu = put(s, 1, 'karasu_tengu', 2);
    s = use(s, s.players[1].pantheonId, 0, 1);
    s = choose(s, tengu, 1);
    if (s.pending) s = choose(s, belenus, 1);
    expect(s.cards[belenus].power).toBe(3);
  });

  it('Imsety +1 move for its owner; Hapy -1 for everyone; Atlantis -1 reserve each reorganization', () => {
    let s = createGame({ seed: 3, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    const carrierId = `x${n++}`;
    s.cards[carrierId] = { id: carrierId, defId: 'harald', owner: 0, power: 2, tired: false, attachments: [] };
    s.players[0].pantheon.push(carrierId);
    attach(s, carrierId, 'imsety');
    s.cards[s.players[1].pantheonId].defId = def(s, 'atlantis');
    s = applyAction(s, { type: 'offer', player: 0, amount: 4 });
    s = applyAction(s, { type: 'offer', player: 1, amount: 1 });
    s = applyAction(s, { type: 'chooseFirst', player: 0, goFirst: true });
    expect(s.oracleStep).toMatchObject({ player: 0, movesLeft: 1 + 1 });
    attach(s, carrierId, 'hapy');
    s = applyAction(s, { type: 'confirmDistribution', player: 0 });
    expect(s.oracleStep).toMatchObject({ player: 1, movesLeft: 2 - 1 });
    const reserve1 = s.players[1].reserve;
    s = applyAction(s, { type: 'confirmDistribution', player: 1 });
    for (let i = 0; i < 3; i++) s = applyAction(applyAction(s, { type: 'pass', player: s.priority }), { type: 'pass', player: s.priority === 0 ? 1 : 0 });
    expect(s.turn).toBe(2);
    expect(s.players[1].reserve).toBe(reserve1 - 1);
  });
});

describe('bot-vs-bot with abilities', () => {
  it('60 games with the starter decks all finish and use abilities', () => {
    const decks = [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] as const;
    let uses = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = simulateGame(seed, CATALOG, [decks[0], decks[1]], 200, undefined, EASY);
      expect(r.finished).toBe(true);
      uses += r.state.log.filter((l) => / uses /.test(l)).length;
    }
    expect(uses).toBeGreaterThan(50);
  });
});
