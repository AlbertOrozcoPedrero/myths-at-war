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
  NT001: [influence([], [{ type: 'addPower', amount: 2, target: choose('Choose your Norse character in an oracle', { who: 'you', zones: ['oracle'], mythology: 'norse' }) }])],

  // ODIN — INFLUENCE: Ready your Norse character.
  NC001: [influence([], [{ type: 'ready', target: choose('Choose your tired Norse character', { who: 'you', mythology: 'norse', tired: true }) }])],

  // THOR — INFLUENCE: Tire Thor: search your design deck for "Mjolnir" and equip it.
  //        CONFRONTATION: Tire an enemy character.
  NC002: [
    influence([tire(self)], [{ type: 'searchEquip', name: 'MJOLNIR', target: self }]),
    confrontation([], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy' }) }]),
  ],

  // EIR — INFLUENCE: Gain 1 POWER on your character.
  NC005: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose your character', { who: 'you' }) }])],

  // FRIGG — INFLUENCE: Look at the top card of your design deck; you may put it at the bottom.
  NC008: [influence([], [{ type: 'peekDesignTop' }])],

  // NORN — INFLUENCE: Tire Norn: draw a card.
  NR002: [influence([tire(self)], [{ type: 'draw', amount: 1 }])],

  // SMITHY — INFLUENCE: Tire Smithy: create a +1 STRENGTH weapon and equip it to one of your characters.
  NR003: [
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
  NR005: [influence([tire(self)], [{ type: 'gainReserve', player: 'you', amount: 1 }])],

  // GUNGNIR — static (gods only, from card data); INFLUENCE: Remove 1 POWER from this character: ready it.
  NQ003: [null, influence([pay(1, carrier)], [{ type: 'ready', target: carrier }])],

  // NORSE ARMOR — INFLUENCE: Remove 1 POWER from this character: gain 1 POWER.
  NQ006: [influence([pay(1, carrier)], [{ type: 'gainReserve', player: 'you', amount: 1 }])],

  // LAGUZ — INFLUENCE: Gain 1 POWER on a character in your oracle.
  NS001: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose a character in your oracle', { who: 'you', zones: ['oracle'] }) }])],

  // BERKANA — INFLUENCE: Gain 1 POWER on a character in your pantheon.
  NS004: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose a character in your pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // FEHU — INFLUENCE: Give the trait WARRIOR to a character.
  NS005: [influence([], [{ type: 'modify', addTraits: ['WARRIOR'], target: choose('Choose a character to become a WARRIOR', {}) }])],

  // ---- Design cards (played from the hand) ----

  // RUNIC POWER — CONFRONTATION: Gain 2 POWER on your God.
  NA004: [confrontation([], [{ type: 'addPower', amount: 2, target: payer }], { payer: { god: true } })],

  // ADRENALINE — CONFRONTATION: Give +2 STRENGTH to your character in the confrontation.
  NA009: [confrontation([], [{ type: 'modify', attack: 2, target: payer }])],

  // REINFORCE THE LINES — CONFRONTATION: Move your character to the battlefield. (Paid by the character that moves.)
  NA005: [confrontation([], [{ type: 'moveToBattlefield', target: payer }], { payer: { zones: ['pantheon'] } })],

  // LOST LUGGAGE — CONFRONTATION: Destroy an equipment.
  NA003: [confrontation([], [{ type: 'destroy', target: choose('Choose an equipment to destroy', { kinds: ['equipment'] }) }])],

  // PREPARATION — INFLUENCE: Choose a god in your oracle with more than half its MAX POWER: move it to your pantheon.
  NA002: [
    influence(
      [{ type: 'select', target: choose('Choose your god in an oracle', { who: 'you', zones: ['oracle'], god: true, moreThanHalfMax: true }, 'god') }],
      [{ type: 'moveToPantheon', target: it('god') }],
    ),
  ],

  // FIRESTORM — ENVIRONMENT, CONFRONTATION: Tire your god: give -1 STRENGTH to each enemy character.
  NA007: [confrontation([tire(choose('Choose your god to tire', { who: 'you', god: true }))], [{ type: 'modify', attack: -1, target: all({ who: 'enemy' }) }])],

  // LAST BREATH — CONFRONTATION: Give +3 STRENGTH to your character; destroy it after the confrontation resolves.
  NA010: [confrontation([], [{ type: 'modify', attack: 3, target: payer }, { type: 'destroyAfterBattle', target: payer }])],

  // TIME LEAP — INFLUENCE: You become the starting player.
  NA006: [influence([], [{ type: 'becomeActive' }])],

  // THE FALL OF BALDR — BATTLE, INFLUENCE: the battle winner destroys an enemy character with MAX POWER ≤ the margin (no reserve loss).
  NA001: [influence([], [{ type: 'battleMode', mode: 'destroyUpToMargin' }])],

  // ---- Events (resolve when revealed) ----

  // NORTHERN LIGHTS — After revealing your oracles, gain 2 POWER on your character in an oracle.
  NE001: [reveal([{ type: 'addPower', amount: 2, target: choose('Choose your character in an oracle', { who: 'you', zones: ['oracle'] }) }], { afterReveal: true })],

  // UP HELLY AA — Give +1 STRENGTH to all your warriors until end of turn.
  NE002: [reveal([{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['WARRIOR'] }) }])],

  // ---- CONFRONTATION abilities (characters use them while fighting) ----

  // TYR — Give +1 STRENGTH to each of your warriors.
  NC004: [confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['WARRIOR'] }) }])],

  // HEIMDALL — Remove 2 POWER from Heimdall: gain 3 POWER in your central reserve.
  NC015: [confrontation([pay(2, self)], [{ type: 'gainReserve', player: 'you', amount: 3 }])],

  // BALDR — Remove 1 POWER from Baldr: move your character to the battlefield.
  NC006: [confrontation([pay(1, self)], [{ type: 'moveToBattlefield', target: choose('Choose your character to send to battle', { who: 'you', zones: ['pantheon'] }) }])],

  // SIGRUN — Destroy a drained mortal (0 POWER, anyone's).
  NC009: [confrontation([], [{ type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true }) }])],

  // YMIR — Tire an enemy.
  NC007: [confrontation([], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy' }) }])],

  // MONUMENT — Tire Monument: give +1 STRENGTH to one of your characters.
  NR004: [confrontation([tire(self)], [{ type: 'modify', attack: 1, target: choose('Choose your character', { who: 'you' }) }])],

  // TORCH — Remove 1 POWER from an enemy character if it does not have the trait FIRE.
  NQ002: [confrontation([], [{ type: 'removePower', amount: 1, target: choose('Choose an enemy without FIRE', { who: 'enemy', withoutTraits: ['FIRE'] }) }])],

  // KINNEVY AMULET — Tire Kinnevy Amulet: ready this character.
  NQ004: [confrontation([tire(self)], [{ type: 'ready', target: carrier }])],

  // SLEIPNIR — Remove 1 POWER from this character: move a mortal from your discard pile to the battlefield (with 0 POWER).
  NQ007: [confrontation([pay(1, carrier)], [{ type: 'moveToBattlefield', target: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true }) }])],

  // EIS — Remove 1 POWER from your summoner: choose an enemy character; move it back to its pantheon.
  NS002: [confrontation([pay(1, carrier)], [{ type: 'moveToPantheon', target: choose('Choose an enemy to send back', { who: 'enemy' }) }])],

  // MANNAZ — Move your mortal to your pantheon: gain 1 POWER.
  NS003: [
    confrontation(
      [{ type: 'select', target: choose('Choose your mortal to move back', { who: 'you', mortal: true }, 'mortal') }],
      [{ type: 'moveToPantheon', target: it('mortal') }, { type: 'gainReserve', player: 'you', amount: 1 }],
    ),
  ],

  // ---- More Norse cards ----

  // NIFLHEIM — Give +1 STRENGTH to your Norse warriors.
  NT002: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', mythology: 'norse', traits: ['WARRIOR'] }) }])],

  // LOKI — If Loki is in your pantheon, move him to the battlefield.
  // Move rule: from the pantheon he can only move himself; from the battlefield, any of your characters in the pantheon.
  NC003: [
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
  NC013B: [influence([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // DÁINN — Ready Dáinn (can be used while tired).
  NC014: [influence([], [{ type: 'ready', target: self }], { whileTired: true })],

  // HELA — Remove 2 POWER from Hela: move a mortal from your discard pile to your pantheon.
  NC017: [influence([pay(2, self)], [{ type: 'moveToPantheon', target: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true }) }])],

  // WELL OF URD — Tire Well of Urd and discard a card: draw two cards.
  NR001: [influence([tire(self), discardCost()], [{ type: 'draw', amount: 2 }])],

  // RAGNAROK — Remove 1 POWER from every character in play.
  NE003: [reveal([removePower(1, all({ zones: IN_PLAY }))])],

  // THE BOND — This turn, mortal characters cannot be destroyed.
  NE004: [reveal([{ type: 'rule', rule: { kind: 'indestructible', filter: { mortal: true } }, duration: 'turn' }])],

  // ODIN'S RING — Give +2 STRENGTH to another player's character.
  NA008: [influence([], [{ type: 'modify', attack: 2, target: choose("Choose another player's character", { who: 'enemy' }) }])],

  // LOKI'S APPLES — Use an ability of an enemy character as if it were yours (that character pays its cost).
  NA011: [influence([], [{ type: 'borrowAbility', from: choose('Choose an enemy character', { who: 'enemy', hasAbility: true }) }])],

  // (was UA002)
  // ANNIHILATION — Destroy a drained mortal.
  NA014: [confrontation([], [{ type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true }) }])],


  // (was UA004)
  // WILDFIRE — Remove 1 POWER from each character on the battlefield.
  NA015: [confrontation([], [removePower(1, all({ zones: ['battlefield'] }))])],


  // (was XC006)
  // THOREY — +1 STRENGTH to your VALKYRIEs.
  NC024: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['VALKYRIE'] }) }])],


  // ---- Binder batch of 2026-12-10 ----

  // MUSPELHEIM — ENVIRONMENT. CONFRONTATION: Give -1 STRENGTH to two of your characters; give -3 STRENGTH to two enemy characters.
  NA016: [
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
  NA017: [confrontation([], [{ type: 'takeControl', until: 'nextMove', noDestroy: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],
};
