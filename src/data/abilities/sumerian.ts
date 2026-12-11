import type { StaticAbility } from '../../engine/effects/types';
import {
  all,
  choose,
  confrontation,
  destroyCost,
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

/** ERA II abilities, aligned with each card's printed abilities. null = not playable yet. */
export const SUMERIAN: Record<string, CardAbilities> = {
  // ---- Pantheons ----

  // ESHARRA — CONFRONTATION: Choose one of your characters: it cannot be moved until the next CONFRONTATION phase (it stays on the battlefield).
  esharra: [confrontation([], [{ type: 'mark', as: 'stayOnBattlefield', target: choose('Choose your character to stay on the battlefield', { who: 'you' }) }])],

  // IRKALLA — INFLUENCE: Gain 2 POWER on your character with the trait DEMON, or give it the trait DEMON permanently.
  irkalla: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Irkalla',
          labels: ['2 POWER on your DEMON', 'Make your character a DEMON'],
          branches: [
            [{ type: 'addPower', amount: 2, target: choose('Choose your DEMON', { who: 'you', traits: ['DEMON'] }) }],
            [{ type: 'modify', addTraits: ['DEMON'], permanent: true, target: choose('Choose your character to become a DEMON', { who: 'you', withoutTraits: ['DEMON'] }) }],
          ],
        },
      ],
    ),
  ],

  // ---- Characters ----

  // ENKI — CONFRONTATION: Move your character from your pantheon to the battlefield; move a character to its pantheon.
  enki: [
    confrontation(
      [],
      [
        { type: 'moveToBattlefield', target: choose('Choose your character in the pantheon', { who: 'you', zones: ['pantheon'] }) },
        { type: 'moveToPantheon', target: choose('Choose a character to send to its pantheon', { zones: ['battlefield'] }) },
      ],
    ),
  ],

  // ANU — CONFRONTATION: No more characters can be moved to the battlefield.
  anu: [confrontation([], [{ type: 'rule', rule: { kind: 'noBattlefieldMoves' }, duration: 'turn' }])],

  // ENLIL — INFLUENCE: Use the ability of a summon in play as if you had it equipped.
  enlil: [
    influence([], [{ type: 'copyAbility', from: choose('Choose a summon in play', { kinds: ['equipment'], summon: true, zones: IN_PLAY, hasAbility: true }), to: self }]),
  ],

  // ERESHKIGAL — CONFRONTATION: Remove 1 POWER from all characters on the battlefield.
  ereshkigal: [confrontation([], [removePower(1, all({ zones: ['battlefield'] }))])],

  // NERGAL — INFLUENCE: Give the trait DEMON to a character.
  nergal: [influence([], [{ type: 'modify', addTraits: ['DEMON'], target: choose('Choose a character to become a DEMON', { withoutTraits: ['DEMON'] }) }])],

  // TIAMAT — CONFRONTATION: Remove up to 3 POWER from a God.
  tiamat: [
    confrontation(
      [],
      [
        { type: 'chooseNumber', prompt: 'How much POWER to remove?', min: 0, max: 3, into: 'x' },
        { type: 'removePower', amount: { number: 'x' }, target: choose('Choose a God', { god: true }) },
      ],
    ),
  ],

  // INANNA — CONFRONTATION: Remove 1 POWER from Inanna: cancel a character's ability.
  inanna: [confrontation([pay(1, self)], [{ type: 'silence', duration: 'turn', oneAbility: true, target: choose('Choose a character to cancel', { hasAbility: true }) }])],

  // ISHTAR — INFLUENCE: Ready your Sumerian character.
  ishtar: [influence([], [{ type: 'ready', target: choose('Choose your tired Sumerian character', { who: 'you', mythology: 'sumerian' }) }])],

  // NINURTA — static: Can carry two weapons.
  //           CONFRONTATION: Tire a character with fewer equipment than Ninurta.
  ninurta: [null, confrontation([], [{ type: 'tire', target: choose('Choose a character with fewer equipment than Ninurta', { fewerEquipmentThan: 'self' }) }])],

  // GILGAMESH — INFLUENCE: Give 2 POWER to Enkidu.
  gilgamesh: [influence([], [{ type: 'addPower', amount: 2, target: choose('Choose Enkidu', { name: 'ENKIDU' }) }])],

  // LAMASSU — CONFRONTATION: Gain 1 POWER on a mortal character in your oracle.
  lamassu: [confrontation([], [{ type: 'addPower', amount: 1, target: choose('Choose a mortal in your oracle', { who: 'you', zones: ['oracle'], mortal: true }) }])],

  // LILITH — static: Costs 2 POWER more for Underworld. (read from the text)
  //          CONFRONTATION: Remove 2 POWER from a character in a pantheon.
  lilith: [null, confrontation([], [removePower(2, choose('Choose a character in a pantheon', { zones: ['pantheon'] }))])],

  // MARDUK — CONFRONTATION: Marduk gains +1 STRENGTH permanently.
  marduk: [confrontation([], [{ type: 'modify', attack: 1, permanent: true, target: self }])],

  // SHAMASH — INFLUENCE: Gain 1 POWER on a God in your oracle.
  shamash: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose a God in your oracle', { who: 'you', zones: ['oracle'], god: true }) }])],

  // APKALLU — CONFRONTATION: Increase the margin of victory by 1.
  apkallu: [confrontation([], [{ type: 'rule', rule: { kind: 'marginDelta', amount: 1 }, duration: 'turn' }])],

  // KINGU — static: Costs 2 POWER more for Underworld. (read from the text)
  //         CONFRONTATION: Give +1 STRENGTH to your characters with the trait MONSTER.
  kingu: [null, confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['MONSTER'] }) }])],

  // SARGON — INFLUENCE: Give +1 STRENGTH to characters with the trait KING/QUEEN.
  sargon: [influence([], [{ type: 'modify', attack: 1, target: all({ traits: ['KING', 'QUEEN'] }) }])],

  // NABU — CONFRONTATION: Tire a resource.
  nabu: [confrontation([], [{ type: 'tire', target: choose('Choose a resource to tire', { kinds: ['resource'], zones: ['pantheon'] }) }])],

  // ASHURBANIPAL — static: Cannot be destroyed.
  ashurbanipal: [null],

  // ENKIDU — static: Cannot meditate.
  enkidu: [null],

  // ---- Resources ----

  // CEDAR FOREST — INFLUENCE: Tire Cedar Forest: create an oracle with a character from your discard pile.
  cedar_forest: [influence([tire(self)], [{ type: 'newOracle', from: choose('Choose a character in your discard', { who: 'you', zones: ['discard'] }) }])],

  // ERIDU — static: Your transfers increase by 1.
  eridu: [null],

  // ETEMENANKI — CONFRONTATION: Tire Etemenanki: tire a character.
  etemenanki: [confrontation([tire(self)], [{ type: 'tire', target: choose('Choose a character to tire', {}) }])],

  // HANGING GARDENS OF BABYLON — INFLUENCE: Tire your character and gain 4 POWER on it.
  hanging_gardens_of_babylon: [
    influence(
      [{ type: 'select', target: choose('Choose your ready character', { who: 'you', tired: false }, 'c') }],
      [
        { type: 'tire', target: it('c') },
        { type: 'addPower', amount: 4, target: it('c') },
      ],
    ),
  ],

  // TOWER OF BABEL — INFLUENCE: Tire Tower of Babel: give the trait DEMON and +3 STRENGTH to your character, and destroy it if it returns to the pantheon this turn.
  tower_of_babel: [
    influence(
      [tire(self)],
      [
        { type: 'modify', addTraits: ['DEMON'], attack: 3, target: choose('Choose your character', { who: 'you' }, 'x') },
        { type: 'destroyIfReturns', target: it('x') },
      ],
    ),
  ],

  // UR — INFLUENCE: Tire Ur: move your character to the battlefield.
  ur: [influence([tire(self)], [{ type: 'moveToBattlefield', target: choose('Choose your character in the pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // NAMMU — INFLUENCE: Tire Nammu: give control of this resource to your opponent permanently; take control of an opposing resource permanently.
  // You take an opposing resource first; then "each player takes control of Nammu": a no-op for you (it is yours), so the opponent gets it.
  nammu: [
    influence(
      [tire(self)],
      [
        { type: 'takeControl', until: 'permanent', target: choose('Choose an opposing resource', { who: 'enemy', kinds: ['resource'], zones: ['pantheon'] }) },
        { type: 'eachPlayer', effects: [{ type: 'takeControl', until: 'permanent', target: self }] },
      ],
    ),
  ],

  // ---- Events ----

  // DESCENT INTO THE UNDERWORLD — Cancel the abilities of all opposing pantheons.
  descent_into_the_underworld: [reveal([{ type: 'silence', duration: 'turn', target: { ref: 'enemyPantheon' } }])],

  // HAMMURABI — This turn you can use an ability of your mortal twice.
  hammurabi: [reveal([{ type: 'rule', rule: { kind: 'extraUse', mortal: true }, duration: 'turn' }])],

  // LIBATIONS — This turn, POWER can only be gained on meditating characters.
  libations: [reveal([{ type: 'rule', rule: { kind: 'gainOnlyMeditating' }, duration: 'turn' }])],

  // ---- Equipment ----

  // CLOAK OF LIGHT — static: This character cannot be destroyed.
  cloak_of_light: [null],

  // SHARUR — CONFRONTATION: Choose a character: it doesn't return to the pantheon at the end of the battle.
  sharur: [confrontation([], [{ type: 'mark', as: 'stayOnBattlefield', target: choose('Choose a character to stay on the battlefield', {}) }])],

  // TABLET OF DESTINIES — static: This character has the traits GOD, DEMON, SUMMONER, KING and SEER.
  tablet_of_destinies: [null],

  // ---- Summons ----

  // ANZU — INFLUENCE: Give +1 STRENGTH and +1 POWER to your MONSTER character.
  anzu: [
    influence(
      [],
      [
        { type: 'modify', attack: 1, target: choose('Choose your MONSTER', { who: 'you', traits: ['MONSTER'] }, 'm') },
        { type: 'addPower', amount: 1, target: it('m') },
      ],
    ),
  ],

  // CONSECRATED STATUE — INFLUENCE: Destroy Consecrated Statue: destroy a summon.
  consecrated_statue: [influence([destroyCost(self)], [{ type: 'destroy', target: choose('Choose a summon to destroy', { kinds: ['equipment'], summon: true, zones: IN_PLAY, not: ['self'] }) }])],

  // ETANA AND THE EAGLE — INFLUENCE: Choose a character: it can't meditate this turn.
  etana_and_the_eagle: [influence([], [{ type: 'rule', rule: { kind: 'noMeditate' }, target: choose('Choose a character', {}), duration: 'turn' }])],

  // MUSHUSSU — INFLUENCE: Destroy a PORTAL.
  mushussu: [influence([], [{ type: 'destroy', target: choose('Choose a PORTAL to destroy', { kinds: ['action'], traits: ['PORTAL'], zones: ['pantheon'] }) }])],

  // ---- Design cards ----

  // FLIGHT OF ADAPA — INFLUENCE: Tire a character with more STRENGTH than MAX POWER.
  flight_of_adapa: [influence([], [{ type: 'tire', target: choose('Choose a character with more STRENGTH than MAX POWER', { attackAboveMaxPower: true }) }])],

  // ISHTAR'S GAZE — INFLUENCE: Reduce by 1 POWER the assignment cost of the next two characters assigned.
  ishtars_gaze: [influence([], [{ type: 'rule', rule: { kind: 'nextAssignCost', amount: -1, count: 2 }, duration: 'turn' }])],

  // ISHTAR'S HEALING — PORTAL. static: If you put into play in the same turn a God, a mortal, a weapon and a summon, gain 10 POWER.
  //                    INFLUENCE: Put this card into play permanently in your pantheon.
  ishtars_healing: [null, influence([], [{ type: 'putIntoPlay' }])],

  // LION HUNT — CONFRONTATION: Destroy a character with 0 MAX POWER in a pantheon.
  lion_hunt: [confrontation([], [{ type: 'destroy', target: choose('Choose a character with 0 MAX POWER in a pantheon', { zones: ['pantheon'], maxMaxPower: 0 }) }])],

  // NERGAL'S PLAGUE — INFLUENCE: Each player must tire a character or resource in their pantheon.
  nergals_plague: [
    influence(
      [],
      [
        {
          type: 'eachPlayer',
          effects: [{ type: 'tire', target: choose('Tire your character or resource in your pantheon', { who: 'you', kinds: ['character', 'resource'], zones: ['pantheon'] }) }],
        },
      ],
    ),
  ],

  // PAZUZU AND LAMASHTU — CONFRONTATION: Move your character to the pantheon: tire an enemy character.
  pazuzu_and_lamashtu: [
    confrontation([{ type: 'moveToPantheon', target: payer }], [{ type: 'tire', target: choose('Choose an enemy character to tire', { who: 'enemy' }) }], {
      movesFighters: true,
    }),
  ],

  // REBELLION OF THE IGIGI — CONFRONTATION: Give -2 MAX POWER permanently to two characters of different mythologies.
  rebellion_of_the_igigi: [
    confrontation(
      [],
      [
        { type: 'modify', maxPower: -2, permanent: true, target: choose('Choose the first character', {}, 'a') },
        { type: 'modify', maxPower: -2, permanent: true, target: choose('Choose a character of another mythology', { otherMythologyThan: 'a', not: ['a'] }, 'b') },
      ],
    ),
  ],

  // THE GREAT GATHERING — BATTLE, CONFRONTATION: Change this confrontation's resolution to the one in the rulebook.
  the_great_gathering: [confrontation([], [{ type: 'battleMode', mode: 'normal' }])],

  // UMU — ENVIRONMENT, CONFRONTATION: Tire all equipment on the battlefield.
  umu: [confrontation([], [{ type: 'tire', target: all({ kinds: ['equipment'], zones: ['battlefield'] }) }])],

  // ---- Binder batch of 2026-12-10 ----

  // MARDUK'S BOW — INFLUENCE: Move this character to the battlefield (no assignment cost; it fights this turn).
  marduks_bow: [influence([], [{ type: 'moveToBattlefield', target: { ref: 'carrier' } }], { movesFighters: true })],

  // MARDUK'S SERRATED DAGGER — CONFRONTATION: Give this character +1 STRENGTH permanently.
  marduks_serrated_dagger: [confrontation([], [{ type: 'modify', attack: 1, permanent: true, target: { ref: 'carrier' } }])],

  // THE CREATION OF MAN — PORTAL. static: Your CONFRONTATION actions can be paid from your reserve.
  //   INFLUENCE: Put this card into play permanently in your pantheon.
  the_creation_of_man: [null, influence([], [{ type: 'putIntoPlay' }])],

  // LAHAMU AND LAHMU — INFLUENCE: All players can play at most two more actions this phase (passing isn't an action).
  lahamu_and_lahmu: [influence([], [{ type: 'rule', rule: { kind: 'actionCap', phase: 'influence', left: [2, 2] }, duration: 'turn' }])],

  // LILITH'S DECEPTION — INFLUENCE: Permanently change a resource's ability from INFLUENCE to CONFRONTATION.
  liliths_deception: [
    influence([], [{ type: 'swapTiming', permanent: true, target: choose('Choose a resource', { kinds: ['resource'], zones: IN_PLAY, hasAbility: true }) }]),
  ],
};

/** Always-on abilities of these cards. */
export const SUMERIAN_STATICS: Record<string, StaticAbility[]> = {
  // CLOAK OF LIGHT — This character cannot be destroyed.
  cloak_of_light: [{ type: 'carrierIndestructible' }],
  // NINURTA — Can carry two weapons.
  ninurta: [{ type: 'weaponSlots', amount: 2 }],
  // ASHURBANIPAL — Cannot be destroyed.
  ashurbanipal: [{ type: 'indestructible' }],
  // ENKIDU — Cannot meditate.
  enkidu: [{ type: 'noMeditate' }],
  // ERIDU — Your transfers increase by 1.
  eridu: [{ type: 'moves', who: 'you', amount: 1 }],
  // TABLET OF DESTINIES — This character has the traits GOD, DEMON, SUMMONER, KING and SEER.
  tablet_of_destinies: [{ type: 'grantTraits', traits: ['GOD', 'DEMON', 'SUMMONER', 'KING', 'SEER'] }],
  // ISHTAR'S HEALING (PORTAL) — Put a God, a mortal, a weapon and a summon into play in the same turn: gain 10 POWER.
  ishtars_healing: [{ type: 'fourKinds', amount: 10 }],
  // THE CREATION OF MAN — Your CONFRONTATION actions can be paid from your reserve.
  the_creation_of_man: [{ type: 'confrontationFromReserve' }],
};
