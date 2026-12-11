import {
  all,
  carrier,
  choose,
  confrontation,
  discardCost,
  IN_PLAY,
  influence,
  it,
  pay,
  payer,
  removePower,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

/**
 * Norse abilities, aligned with each card's printed abilities.
 * null = not playable yet (CONFRONTATION, static, or waiting on a rules answer).
 */
export const NORSE: Record<string, CardAbilities> = {
  // ASGARD — INFLUENCE: Gain 2 POWER on your Norse character in an oracle.
  asgard: [influence([], [{ type: 'addPower', amount: 2, target: choose('Choose your Norse character in an oracle', { who: 'you', zones: ['oracle'], mythology: 'norse' }) }])],

  // ODIN — INFLUENCE: Ready your Norse character.
  odin: [influence([], [{ type: 'ready', target: choose('Choose your tired Norse character', { who: 'you', mythology: 'norse' }) }])],

  // THOR — INFLUENCE: Tire Thor: search your design deck for "Mjolnir" and equip it.
  //        CONFRONTATION: Tire an enemy character.
  thor: [
    influence([tire(self)], [{ type: 'searchEquip', name: 'MJOLNIR', target: self }]),
    confrontation([], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy' }) }]),
  ],

  // EIR — INFLUENCE: Gain 1 POWER on your character.
  eir: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose your character', { who: 'you' }) }])],

  // FRIGG — INFLUENCE: Look at the top card of your design deck; you may put it at the bottom.
  frigg: [influence([], [{ type: 'peekDesignTop' }])],

  // NORN — INFLUENCE: Tire Norn: draw a card.
  norn: [influence([tire(self)], [{ type: 'draw', amount: 1 }])],

  // SMITHY — INFLUENCE: Tire Smithy: create a +1 STRENGTH weapon and equip it to one of your characters.
  smithy: [
    influence(
      [tire(self)],
      [
        {
          type: 'createEquipment',
          token: { key: 'smithy-weapon', name: 'FORGED WEAPON', kind: 'equipment', slot: 'weapon', attack: 1, maxPower: 0 },
          target: choose('Choose your character to get the weapon', { who: 'you', freeSlot: 'weapon' }),
        },
      ],
    ),
  ],

  // ROKSTENEN — INFLUENCE: Tire Rokstenen: gain 1 POWER.
  rokstenen: [influence([tire(self)], [{ type: 'gainReserve', player: 'you', amount: 1 }])],

  // GUNGNIR — static (gods only, from card data); INFLUENCE: Remove 1 POWER from this character: ready it.
  gungnir: [null, influence([pay(1, carrier)], [{ type: 'ready', target: carrier }])],

  // NORSE ARMOR — INFLUENCE: Remove 1 POWER from this character: gain 1 POWER.
  norse_armor: [influence([pay(1, carrier)], [{ type: 'gainReserve', player: 'you', amount: 1 }])],

  // LAGUZ — INFLUENCE: Gain 1 POWER on a character in your oracle.
  laguz: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose a character in your oracle', { who: 'you', zones: ['oracle'] }) }])],

  // BERKANA — INFLUENCE: Gain 1 POWER on a character in your pantheon.
  berkana: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose a character in your pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // FEHU — INFLUENCE: Give the trait WARRIOR to a character.
  fehu: [influence([], [{ type: 'modify', addTraits: ['WARRIOR'], target: choose('Choose a character to become a WARRIOR', {}) }])],

  // ---- Design cards (played from the hand) ----

  // RUNIC POWER — CONFRONTATION: Gain 2 POWER on your God.
  runic_power: [confrontation([], [{ type: 'addPower', amount: 2, target: payer }], { payer: { god: true } })],

  // ADRENALINE — CONFRONTATION: Give +2 STRENGTH to your character in the confrontation.
  adrenaline: [confrontation([], [{ type: 'modify', attack: 2, target: payer }])],

  // REINFORCE THE LINES — CONFRONTATION: Move your character to the battlefield. (Paid by the character that moves.)
  reinforce_the_lines: [confrontation([], [{ type: 'moveToBattlefield', target: payer }], { payer: { zones: ['pantheon'] } })],

  // LOST LUGGAGE — CONFRONTATION: Destroy an equipment.
  lost_luggage: [confrontation([], [{ type: 'destroy', target: choose('Choose an equipment to destroy', { kinds: ['equipment'] }) }])],

  // PREPARATION — INFLUENCE: Choose a god in your oracle with more than half its MAX POWER: move it to your pantheon.
  preparation: [
    influence(
      [{ type: 'select', target: choose('Choose your god in an oracle', { who: 'you', zones: ['oracle'], god: true, moreThanHalfMax: true }, 'god') }],
      [{ type: 'moveToPantheon', target: it('god') }],
    ),
  ],

  // FIRESTORM — ENVIRONMENT, CONFRONTATION: Tire your god: give -1 STRENGTH to each enemy character.
  firestorm: [confrontation([tire(choose('Choose your god to tire', { who: 'you', god: true }))], [{ type: 'modify', attack: -1, target: all({ who: 'enemy' }) }])],

  // LAST BREATH — CONFRONTATION: Give +3 STRENGTH to your character; destroy it after the confrontation resolves.
  last_breath: [confrontation([], [{ type: 'modify', attack: 3, target: payer }, { type: 'destroyAfterBattle', target: payer }])],

  // TIME LEAP — INFLUENCE: You become the starting player.
  time_leap: [influence([], [{ type: 'becomeActive' }])],

  // THE FALL OF BALDR — BATTLE, INFLUENCE: the battle winner destroys an enemy character with MAX POWER ≤ the margin (no reserve loss).
  the_fall_of_baldr: [influence([], [{ type: 'battleMode', mode: 'destroyUpToMargin' }])],

  // ---- Events (resolve when revealed) ----

  // NORTHERN LIGHTS — After revealing your oracles, gain 2 POWER on your character in an oracle.
  northern_lights: [reveal([{ type: 'addPower', amount: 2, target: choose('Choose your character in an oracle', { who: 'you', zones: ['oracle'] }) }], { afterReveal: true })],

  // UP HELLY AA — Give +1 STRENGTH to all your warriors until end of turn.
  up_helly_aa: [reveal([{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['WARRIOR'] }) }])],

  // ---- CONFRONTATION abilities (characters use them while fighting) ----

  // TYR — Give +1 STRENGTH to each of your warriors.
  tyr: [confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['WARRIOR'] }) }])],

  // HEIMDALL — Remove 2 POWER from Heimdall: gain 3 POWER in your central reserve.
  heimdall: [confrontation([pay(2, self)], [{ type: 'gainReserve', player: 'you', amount: 3 }])],

  // BALDR — Remove 1 POWER from Baldr: move your character to the battlefield.
  baldr: [confrontation([pay(1, self)], [{ type: 'moveToBattlefield', target: choose('Choose your character to send to battle', { who: 'you', zones: ['pantheon'] }) }])],

  // SIGRUN — Destroy a drained mortal (0 POWER, anyone's).
  sigrun: [confrontation([], [{ type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true }) }])],

  // YMIR — Tire an enemy.
  ymir: [confrontation([], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy' }) }])],

  // MONUMENT — Tire Monument: give +1 STRENGTH to one of your characters.
  monument: [confrontation([tire(self)], [{ type: 'modify', attack: 1, target: choose('Choose your character', { who: 'you' }) }])],

  // TORCH — Remove 1 POWER from an enemy character if it does not have the trait FIRE.
  torch: [confrontation([], [{ type: 'removePower', amount: 1, target: choose('Choose an enemy without FIRE', { who: 'enemy', withoutTraits: ['FIRE'] }) }])],

  // KINNEVY AMULET — Tire Kinnevy Amulet: ready this character.
  kinnevy_amulet: [confrontation([tire(self)], [{ type: 'ready', target: carrier }])],

  // SLEIPNIR — Remove 1 POWER from this character: move a mortal from your discard pile to the battlefield (with 0 POWER).
  sleipnir: [confrontation([pay(1, carrier)], [{ type: 'moveToBattlefield', target: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true }) }])],

  // EIS — Remove 1 POWER from your summoner: choose an enemy character; move it back to its pantheon.
  eis: [confrontation([pay(1, carrier)], [{ type: 'moveToPantheon', target: choose('Choose an enemy to send back', { who: 'enemy' }) }])],

  // MANNAZ — Move your mortal to your pantheon: gain 1 POWER.
  mannaz: [
    confrontation(
      [{ type: 'select', target: choose('Choose your mortal to move back', { who: 'you', mortal: true }, 'mortal') }],
      [{ type: 'moveToPantheon', target: it('mortal') }, { type: 'gainReserve', player: 'you', amount: 1 }],
    ),
  ],

  // ---- More Norse cards ----

  // NIFLHEIM — Give +1 STRENGTH to your Norse warriors.
  niflheim: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', mythology: 'norse', traits: ['WARRIOR'] }) }])],

  // LOKI — If Loki is in your pantheon, move him to the battlefield.
  // Move rule: from the pantheon he can only move himself; from the battlefield, any of your characters in the pantheon.
  loki: [
    confrontation(
      [],
      [
        {
          type: 'if',
          test: { card: self, filter: { zones: ['pantheon'] } },
          then: [{ type: 'moveToBattlefield', target: self }],
          else: [{ type: 'moveToBattlefield', target: choose('Choose your character in the pantheon', { who: 'you', zones: ['pantheon'] }) }],
        },
      ],
      { fromPantheon: true },
    ),
  ],

  // SURTUR — Remove 1 POWER from an enemy character.
  surtur: [influence([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // DÁINN — Ready Dáinn (can be used while tired).
  dainn: [influence([], [{ type: 'ready', target: self }], { whileTired: true })],

  // HELA — Remove 2 POWER from Hela: move a mortal from your discard pile to your pantheon.
  hela: [influence([pay(2, self)], [{ type: 'moveToPantheon', target: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true }) }])],

  // WELL OF URD — Tire Well of Urd and discard a card: draw two cards.
  well_of_urd: [influence([tire(self), discardCost()], [{ type: 'draw', amount: 2 }])],

  // RAGNAROK — Remove 1 POWER from every character in play.
  ragnarok: [reveal([removePower(1, all({ zones: IN_PLAY }))])],

  // THE BOND — This turn, mortal characters cannot be destroyed.
  the_bond: [reveal([{ type: 'rule', rule: { kind: 'indestructible', filter: { mortal: true } }, duration: 'turn' }])],

  // ODIN'S RING — Give +2 STRENGTH to another player's character.
  odins_ring: [influence([], [{ type: 'modify', attack: 2, target: choose("Choose another player's character", { who: 'enemy' }) }])],

  // LOKI'S APPLES — Use an ability of an enemy character as if it were yours (that character pays its cost).
  lokis_apples: [influence([], [{ type: 'borrowAbility', from: choose('Choose an enemy character', { who: 'enemy', hasAbility: true }) }])],

  // ANNIHILATION — Destroy a drained mortal.
  annihilation: [confrontation([], [{ type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true }) }])],


  // WILDFIRE — Remove 1 POWER from each character on the battlefield.
  wildfire: [confrontation([], [removePower(1, all({ zones: ['battlefield'] }))])],


  // THOREY — +1 STRENGTH to your VALKYRIEs.
  thorey: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['VALKYRIE'] }) }])],


  // ---- Binder batch of 2026-12-10 ----

  // MUSPELHEIM — ENVIRONMENT. CONFRONTATION: Give -1 STRENGTH to two of your characters; give -3 STRENGTH to two enemy characters.
  muspelheim: [
    confrontation(
      [],
      [
        { type: 'modify', attack: -1, target: { choose: { who: 'you' }, prompt: 'Choose two of your fighters (-1 STRENGTH)', min: 2, max: 2 } },
        { type: 'modify', attack: -3, target: { choose: { who: 'enemy' }, prompt: 'Choose two enemy fighters (-3 STRENGTH)', min: 2, max: 2 } },
      ],
    ),
  ],

  // FREYA'S SPELL — CONFRONTATION: Take control of an enemy character until you play your next action, or give it back
  //   before the confrontation resolves. You can't destroy it.
  freyas_spell: [confrontation([], [{ type: 'takeControl', until: 'nextMove', noDestroy: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],
};
