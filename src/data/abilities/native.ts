import type { CharacterTokenSpec, Effect, StaticAbility } from '../../engine/effects/types';
import {
  addPower,
  all,
  ANY_KIND,
  choose,
  confrontation,
  destroyCost,
  drainCost,
  gain,
  IN_PLAY,
  influence,
  it,
  ORACLE_TOP,
  pay,
  payer,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

/** A SPIRIT character token. Each card has its own key (token defs are shared by key). */
const spirit = (key: string, attack: number, maxPower: number, power: number): CharacterTokenSpec => ({
  key,
  name: 'SPIRIT',
  attack,
  power,
  maxPower,
  traits: ['SPIRIT'],
});

/** "Choose a card in play: it doesn't ready during the next REORGANIZATION." */
const noReadyInPlay: Effect = {
  type: 'mark',
  as: 'noReady',
  target: choose("Choose a card in play that won't ready", { zones: IN_PLAY, kinds: ['character', 'resource', 'equipment'] }),
};

/** ERA II abilities, aligned with each card's printed abilities. null = not playable yet. */
export const NATIVE: Record<string, CardAbilities> = {
  // ADLIVUN — CONFRONTATION: Choose your character: its STRENGTH counts even if it is drained.
  TT001: [confrontation([], [{ type: 'mark', as: 'drainedFighter', target: choose('Choose your character', { who: 'you' }) }])],

  // THE CELESTIAL ISLAND — CONFRONTATION: Create a character (Spirit 2 STRENGTH / 0 cost / 2 MAX POWER / 1 POWER). Destroy it at the end of CONFRONTATION.
  TT002: [confrontation([], [{ type: 'createCharacter', token: spirit('celestial-island-spirit', 2, 2, 1), onBattlefield: true, destroyAfterBattle: true }])],

  // SEDNA — CONFRONTATION: Drain your character with at least 1 POWER: drain an enemy character.
  TC001: [
    confrontation(
      [drainCost(choose('Choose your character to drain (at least 1 POWER)', { who: 'you', minPower: 1 }))],
      [{ type: 'drain', target: choose('Choose an enemy character to drain', { who: 'enemy' }) }],
    ),
  ],

  // ATAENSIC — CONFRONTATION: Give -2 STRENGTH to an enemy character.
  TC002: [confrontation([], [{ type: 'modify', attack: -2, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // TAWISKARON — CONFRONTATION: Destroy your mortal: create a character (Spirit 3 STRENGTH / 0 cost / 0 MAX POWER / 1 POWER) on the battlefield.
  TC003: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }))],
      [{ type: 'createCharacter', token: spirit('tawiskaron-spirit', 3, 0, 1), onBattlefield: true }],
    ),
  ],

  // HAHGWEHDIYU — CONFRONTATION: Give +1 STRENGTH to your SPIRIT characters.
  TC004: [confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['SPIRIT'] }) }])],

  // THE CREATOR — CONFRONTATION: Destroy X of your characters with the trait SPIRIT: gain 2 POWER for each character destroyed this way.
  TC005: [
    confrontation(
      [destroyCost({ choose: { who: 'you', traits: ['SPIRIT'] }, prompt: 'Choose your SPIRIT characters to destroy', as: 'x', min: 1, max: 9 })],
      [gain({ countVar: 'x' }), gain({ countVar: 'x' })],
    ),
  ],

  // HENO — CONFRONTATION: Tire an enemy character.
  TC006: [confrontation([], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy', tired: false }) }])],

  // YA-O-GAH, THE BEAR — CONFRONTATION: Drain an enemy mortal.
  TC007: [confrontation([], [{ type: 'drain', target: choose('Choose an enemy mortal to drain', { who: 'enemy', mortal: true }) }])],

  // CRAZY HORSE — INFLUENCE: Move your WARRIOR to the battlefield.
  TC008: [influence([], [{ type: 'moveToBattlefield', target: choose('Choose your WARRIOR', { who: 'you', traits: ['WARRIOR'], zones: ['pantheon'] }) }])],

  // DA-JO-JI, THE PANTHER — CONFRONTATION: Choose a card in play: it doesn't ready during the next REORGANIZATION.
  TC009: [confrontation([], [noReadyInPlay])],

  // GAOH — INFLUENCE: Your character gains the trait SPIRIT; if it is Native, permanently.
  TC010: [
    influence(
      [{ type: 'select', target: choose('Choose your character to become a SPIRIT', { who: 'you' }, 'c') }],
      [
        {
          type: 'if',
          test: { card: it('c'), filter: { mythology: 'native' } },
          then: [{ type: 'modify', addTraits: ['SPIRIT'], permanent: true, target: it('c') }],
          else: [{ type: 'modify', addTraits: ['SPIRIT'], target: it('c') }],
        },
      ],
    ),
  ],

  // JOGAOH — INFLUENCE: Create a character (Spirit 0 STRENGTH / 0 cost / 2 MAX POWER / 0 POWER).
  TC011: [influence([], [{ type: 'createCharacter', token: spirit('jogaoh-spirit', 0, 2, 0) }])],

  // MANITOU — INFLUENCE: Move your SPIRIT character to the battlefield.
  TC012: [influence([], [{ type: 'moveToBattlefield', target: choose('Choose your SPIRIT character', { who: 'you', traits: ['SPIRIT'], zones: ['pantheon'] }) }])],

  // GA-GAAH, THE CROW — INFLUENCE: A resource in your oracle gains 1 POWER.
  TC013: [influence([], [addPower(1, choose('Choose a resource in your oracle', { who: 'you', zones: ['oracle'], kinds: ['resource'] }))])],

  // GENDEWITHA — INFLUENCE: Tire your WARRIOR: give -2 STRENGTH to an enemy character.
  TC014: [
    influence(
      [tire(choose('Choose your WARRIOR to tire', { who: 'you', traits: ['WARRIOR'], tired: false }))],
      [{ type: 'modify', attack: -2, target: choose('Choose an enemy character', { who: 'enemy' }) }],
    ),
  ],

  // NEOGA, THE DEER — INFLUENCE: Gain 2 POWER on your SPIRIT character.
  TC015: [influence([], [addPower(2, choose('Choose your SPIRIT character', { who: 'you', traits: ['SPIRIT'] }))])],

  // OSKEHA, THE FERRET — CONFRONTATION: Give -1 STRENGTH to an enemy character.
  TC016: [confrontation([], [{ type: 'modify', attack: -1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // WALKING BEAR — INFLUENCE: Choose your WARRIOR: its STRENGTH counts even if it is drained.
  TC017: [influence([], [{ type: 'mark', as: 'drainedFighter', target: choose('Choose your WARRIOR', { who: 'you', traits: ['WARRIOR'] }) }])],

  // HIAWATHA — CONFRONTATION: Gain 1 POWER on your god in an oracle.
  TC018: [confrontation([], [addPower(1, choose('Choose your god in an oracle', { who: 'you', zones: ['oracle'], god: true }))])],

  // SOSONDOWAH — INFLUENCE: Move this character to the battlefield.
  TC020: [influence([], [{ type: 'moveToBattlefield', target: self }])],

  // WENDIGO — INFLUENCE: Copy the STRENGTH of your SPIRIT character.
  TC021: [influence([], [{ type: 'copyAttack', from: choose('Choose your SPIRIT character', { who: 'you', traits: ['SPIRIT'], not: ['self'] }), to: self }])],

  // KWAKWAKA'WAKW — CONFRONTATION: Create a character (Spirit 2 STRENGTH / 0 cost / 2 MAX POWER / 2 POWER). (No tire: once per turn.)
  TR001: [confrontation([], [{ type: 'createCharacter', token: spirit('kwakwakawakw-spirit', 2, 2, 2) }])],

  // LONGHOUSE — INFLUENCE: Destroy your SPIRIT character: gain POWER equal to its STRENGTH.
  // (STRENGTH is read before the destroy: a destroyed token vanishes.)
  TR002: [
    influence(
      [{ type: 'select', target: choose('Choose your SPIRIT character to destroy', { who: 'you', traits: ['SPIRIT'] }, 'c') }],
      [gain({ stat: 'attack', of: it('c') }), { type: 'destroy', target: it('c') }],
    ),
  ],

  // THE GREAT APPLE TREE — INFLUENCE: Tire The Great Apple Tree: your character of your mythology gains 1 POWER.
  TR003: [influence([tire(self)], [addPower(1, choose('Choose your character of your mythology', { who: 'you', yourMythology: true }))])],

  // TIPI — INFLUENCE: Your characters on the battlefield gain 1 POWER. (No tire: once per turn.)
  TR004: [influence([], [addPower(1, all({ who: 'you', zones: ['battlefield'] }))])],

  // PEACE PIPE RITE — This turn, characters cannot be assigned if their controller has less than 2 POWER in their reserve.
  TE001: [reveal([{ type: 'rule', rule: { kind: 'assignNeedsReserve', amount: 2 }, duration: 'turn' }])],

  // SCALPING RITE — Move a character to the battlefield.
  TE002: [reveal([{ type: 'moveToBattlefield', target: choose('Choose a character to move to the battlefield', { zones: ['pantheon'] }) }])],

  // TRIBAL DANCE — You become the starting player, or your transfer increases by 1.
  TE003: [
    reveal([
      {
        type: 'choice',
        prompt: 'Tribal Dance',
        labels: ['Become the starting player', '+1 transfer this turn'],
        branches: [[{ type: 'becomeActive' }], [{ type: 'transfers', player: 'you', amount: 1, permanent: false }]],
      },
    ]),
  ],

  // PEACE PIPE — INFLUENCE: Choose a ready character of each player: they can't be assigned this turn.
  TQ001: [
    influence(
      [],
      [
        { type: 'preventAssign', target: choose('Choose your ready character', { who: 'you', tired: false, zones: ['pantheon'] }) },
        { type: 'preventAssign', target: choose('Choose an enemy ready character', { who: 'enemy', tired: false, zones: ['pantheon'] }) },
      ],
    ),
  ],

  // SCALPING KNIFE — CONFRONTATION: Give -1 MAX POWER permanently to an enemy character.
  TQ002: [confrontation([], [{ type: 'modify', maxPower: -1, permanent: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // TOMAHAWK — static: Can only be equipped to a WARRIOR.
  TQ003: [null],

  // VOTIVE AXE — CONFRONTATION: Choose a character: it can't gain POWER this turn.
  TQ004: [confrontation([], [{ type: 'rule', rule: { kind: 'noGain' }, target: choose('Choose a character', {}), duration: 'turn' }])],

  // AGRIMONY — CONFRONTATION: Remove all STRENGTH bonuses and penalties from a character.
  TS001: [confrontation([], [{ type: 'clearAttackChanges', which: 'all', target: choose('Choose a character', {}) }])],

  // ALGONQUIN TAILORING — INFLUENCE: Move one of your equipments between two of your characters, ignoring its cost.
  TS002: [
    influence(
      [],
      [
        {
          type: 'moveEquipment',
          equipment: choose('Choose your equipment to move', { who: 'you', kinds: ['equipment'], zones: IN_PLAY }),
          to: choose('Choose your character to receive it', { who: 'you', zones: IN_PLAY }),
        },
      ],
    ),
  ],

  // BONE ORNAMENTS — INFLUENCE: Your SPIRIT character gains 1 POWER.
  TS003: [influence([], [addPower(1, choose('Choose your SPIRIT character', { who: 'you', traits: ['SPIRIT'] }))])],

  // OYANDONE — INFLUENCE: Your character permanently gains the trait SPIRIT.
  TS004: [influence([], [{ type: 'modify', addTraits: ['SPIRIT'], permanent: true, target: choose('Choose your character', { who: 'you' }) }])],

  // ---- Design cards (played from the hand) ----

  // FLIGHT OF THE EAGLE — INFLUENCE: Each player must move a character to the battlefield.
  TA001: [
    influence(
      [],
      [{ type: 'eachPlayer', effects: [{ type: 'moveToBattlefield', target: choose('Choose your character to move to the battlefield', { who: 'you', zones: ['pantheon'] }) }] }],
      { movesFighters: true },
    ),
  ],

  // GHOST DANCE — CONFRONTATION: Tire all characters in the opposing pantheon.
  TA002: [confrontation([], [{ type: 'tire', target: all({ who: 'enemy', zones: ['pantheon'] }) }])],

  // HIAWATHA AND DEGANAWIDAH — CONFRONTATION: Give +1 STRENGTH to your character for each different mythology your opponent has in play.
  TA003: [
    confrontation(
      [],
      [{ type: 'modify', attack: { distinctMythologies: { who: 'enemy', zones: IN_PLAY, kinds: ['character'] } }, target: payer }],
    ),
  ],

  // RITE OF PASSAGE — INFLUENCE: Destroy your SPIRIT character: move a mortal WARRIOR from your discard pile to your pantheon.
  TA004: [
    influence(
      [destroyCost(choose('Choose your SPIRIT character to destroy', { who: 'you', traits: ['SPIRIT'] }))],
      [{ type: 'moveToPantheon', target: choose('Choose a mortal WARRIOR in your discard', { who: 'you', zones: ['discard'], mortal: true, traits: ['WARRIOR'] }) }],
    ),
  ],

  // SHAMAN'S VISIONS — CONFRONTATION: Choose a card in play: it doesn't ready during the next REORGANIZATION.
  TA005: [confrontation([], [noReadyInPlay])],

  // THE TURTLE'S BACK — INFLUENCE: Name Action or Equipment: look at the top card of a player's design deck; if it is of the named type, discard it.
  TA006: [
    influence([], [
      {
        type: 'choice',
        prompt: 'Name a type',
        labels: ['Action', 'Equipment'],
        branches: [
          [
          {
            type: 'choice',
            prompt: 'Whose design deck?',
            labels: ['Yours', "Your opponent's"],
            branches: [
              [{ type: 'discardDesignTopIf', player: 'you', kinds: ['action'] }],
              [{ type: 'discardDesignTopIf', player: 'opponent', kinds: ['action'] }],
            ],
          },
        ],
          [
          {
            type: 'choice',
            prompt: 'Whose design deck?',
            labels: ['Yours', "Your opponent's"],
            branches: [
              [{ type: 'discardDesignTopIf', player: 'you', kinds: ['equipment'] }],
              [{ type: 'discardDesignTopIf', player: 'opponent', kinds: ['equipment'] }],
            ],
          },
        ],
        ],
      },
    ]),
  ],

  // THE TWELVE YEARS — INFLUENCE: Remove 1 POWER from your character: permanently give +1 STRENGTH and the trait WARRIOR to that character.
  TA007: [
    influence(
      [pay(1, choose('Choose your character to pay 1 POWER', { who: 'you' }, 'c'))],
      [{ type: 'modify', attack: 1, addTraits: ['WARRIOR'], permanent: true, target: it('c') }],
    ),
  ],

  // THE UNDERWORLD — INFLUENCE: Each player must discard the top card of one of their oracles.
  TA008: [
    influence(
      [],
      [{ type: 'eachPlayer', effects: [{ type: 'discardOracleTop', target: choose('Choose one of your oracles to discard its top card', { who: 'you', zones: ORACLE_TOP, kinds: ANY_KIND }) }] }],
    ),
  ],
};

/** Always-on abilities of these cards. */
export const NATIVE_STATICS: Record<string, StaticAbility[]> = {
  // TOMAHAWK — Can only be equipped to a WARRIOR.
  TQ003: [{ type: 'equipRestriction', traits: ['WARRIOR'] }],
};
