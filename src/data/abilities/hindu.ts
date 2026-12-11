import type { StaticAbility } from '../../engine/effects/types';
import {
  addPower,
  all,
  ANY_KIND,
  carrier,
  choose,
  confrontation,
  destroyCost,
  gain,
  IN_PLAY,
  influence,
  it,
  pay,
  removePower,
  reserve,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

/** ERA II abilities, aligned with each card's printed abilities. null = not playable yet. */
export const HINDU: Record<string, CardAbilities> = {
  // LOKA — static: Your characters can meditate in CONFRONTATION.
  //        INFLUENCE: Give the trait GOD to a character until your next INFLUENCE phase.
  loka: [
    null,
    influence([], [{ type: 'modify', addTraits: ['GOD'], untilYourNextInfluence: true, target: choose('Choose a character', {}) }]),
  ],

  // NARAKA — CONFRONTATION: Tire your character with the trait SUMMONER: draw a card.
  naraka: [confrontation([tire(choose('Choose your SUMMONER to tire', { who: 'you', traits: ['SUMMONER'] }))], [{ type: 'draw', amount: 1 }])],

  // ---- Characters ----

  // VISHNU — CONFRONTATION: Your Hindu character gains as much POWER as needed to reach its MAX POWER.
  vishnu: [confrontation([], [{ type: 'fillPower', target: choose('Choose your Hindu character', { who: 'you', mythology: 'hindu' }) }])],

  // DURGA — CONFRONTATION: Destroy your mortal: draw cards equal to half its MAX POWER.
  durga: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true, zones: IN_PLAY }, 'm'))],
      [{ type: 'draw', amount: { stat: 'maxPower', of: it('m'), half: true } }],
    ),
  ],

  // LAKSHMI — CONFRONTATION: All characters on the battlefield gain 1 POWER.
  lakshmi: [confrontation([], [addPower(1, all({ zones: ['battlefield'] }))])],

  // BHUDEVI — CONFRONTATION: Give -2 STRENGTH to your character that is not drained: gain 2 POWER on your character in your oracle.
  bhudevi: [
    confrontation(
      [{ type: 'select', target: choose('Choose your character (not drained) to get -2 STRENGTH', { who: 'you', drained: false }, 'c') }],
      [
        { type: 'modify', attack: -2, target: it('c') },
        addPower(2, choose('Choose your character in your oracle', { who: 'you', zones: ['oracle'] })),
      ],
    ),
  ],

  // HANUMAN — INFLUENCE: Remove 1 POWER from Hanuman: create a spirit (character 1 STRENGTH / 2 MAX POWER) and gain 1 POWER on it.
  hanuman: [
    influence(
      [pay(1, self)],
      [{ type: 'createCharacter', token: { key: 'hanuman-spirit', name: 'SPIRIT', attack: 1, power: 1, maxPower: 2 } }],
    ),
  ],

  // SHIVA — static: Can carry two weapons.
  //         CONFRONTATION: Remove 1 POWER from all your characters: gain as much POWER as you removed.
  shiva: [null, confrontation([], [removePower(1, all({ who: 'you', zones: IN_PLAY })), gain({ removed: true })])],

  // GAJENDRA — CONFRONTATION: Your opponent's next action that targets one or more characters must target Gajendra.
  gajendra: [confrontation([], [{ type: 'rule', rule: { kind: 'mustTarget' }, duration: 'turn' }])],

  // GANESHA — INFLUENCE: Tire Ganesha: next turn all players play the TRANSFER phase after CONFRONTATION.
  ganesha: [influence([tire(self)], [{ type: 'phaseOrder', when: 'nextTurn', move: 'oracle', after: 'confrontation' }])],

  // BRAHMA — INFLUENCE: Reveal, or turn face down, a card in an oracle that has no POWER on it.
  brahma: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Reveal or turn face down?',
          labels: ['Reveal a face-down card', 'Turn a face-up card face down'],
          branches: [
            [{ type: 'revealOracle', target: choose('Choose a face-down oracle card', { who: 'any', zones: ['oracleHidden'], kinds: ANY_KIND }) }],
            [{ type: 'hideOracle', target: choose('Choose a face-up oracle card with no POWER', { who: 'any', zones: ['oracle'], kinds: ANY_KIND, drained: true }) }],
          ],
        },
      ],
    ),
  ],

  // KALI — static: Can carry up to eight weapons.
  kali: [null],

  // KRISHNA — INFLUENCE: Tire your mortal: give 2 POWER to your God.
  krishna: [influence([tire(choose('Choose your mortal to tire', { who: 'you', mortal: true }))], [addPower(2, choose('Choose your God', { who: 'you', god: true }))])],

  // KUBERA — CONFRONTATION: Gain 2 POWER.
  kubera: [confrontation([], [gain(2)])],

  // MATAJI — INFLUENCE: Copy the ability of a mortal in your discard pile.
  mataji: [
    influence([], [{ type: 'copyAbility', from: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true, hasAbility: true }), to: self }]),
  ],

  // VINATA — CONFRONTATION: Tire a character with the trait GOD.
  vinata: [confrontation([], [{ type: 'tire', target: choose('Choose a God to tire', { god: true }) }])],

  // BALI — CONFRONTATION: Permanently regain control of a character.
  // (Your own character that the opponent controls. Needs the `stolen` filter to work in matches().)
  bali: [
    confrontation([], [{ type: 'takeControl', until: 'permanent', target: choose('Choose your character the opponent controls', { who: 'enemy', stolen: true, zones: IN_PLAY }) }]),
  ],

  // ---- Resources ----

  // NARMADA — CONFRONTATION: Tire Narmada: ready your character.
  narmada: [confrontation([tire(self)], [{ type: 'ready', target: choose('Choose your tired character', { who: 'you' }) }])],

  // PATALA — INFLUENCE: Tire Patala: tire an equipment.
  patala: [influence([tire(self)], [{ type: 'tire', target: choose('Choose an equipment to tire', { kinds: ['equipment'] }) }])],

  // PRAJAPATI — static: Your hand limit increases by 1.
  prajapati: [null],

  // RED FORT OF AGRA — INFLUENCE: Tire Red Fort of Agra: look at the top two cards of your design deck; draw one.
  red_fort_of_agra: [influence([tire(self)], [{ type: 'pickFromDesignTop', amount: 2 }])],

  // ---- Events ----

  // SAMSARA — This turn, the REORGANIZATION phase is played before CONFRONTATION if it has not been played yet.
  //   Reorganization moves before Assignment + Confrontation; after the battle there's no second one.
  samsara: [reveal([{ type: 'phaseOrder', when: 'thisTurn', move: 'reorganization', before: 'confrontation' }])],

  // WORLD DESTRUCTION — Tire all cards in play.
  // Every card in play: characters, resources, equipment, PORTAL and NEWS cards (pantheon cards aren't cards in play).
  world_destruction: [
    reveal([
      { type: 'tire', target: all({ zones: [...IN_PLAY!, 'news'], kinds: ['character', 'resource', 'equipment', 'action'] }) },
    ]),
  ],

  // WORLD RENEWAL — This turn, the CONFRONTATION phase is played before INFLUENCE if it has not been played yet.
  world_renewal: [reveal([{ type: 'phaseOrder', when: 'thisTurn', move: 'confrontation', before: 'influence' }])],

  // ---- Equipment ----

  // AMRITA — INFLUENCE: Permanently return a removed trait or ability to a character.
  amrita: [influence([], [{ type: 'restore', target: choose('Choose a character that lost a trait or ability', { zones: IN_PLAY, hasRemoved: true }) }])],

  // KUMBHA — static (gods only, from the text); INFLUENCE: Destroy Kumbha: move your Hindu God from your discard pile to your pantheon.
  kumbha: [
    null,
    influence(
      [destroyCost(self)],
      [{ type: 'moveToPantheon', target: choose('Choose your Hindu God in your discard', { who: 'you', zones: ['discard'], mythology: 'hindu', god: true }) }],
    ),
  ],

  // LINGA — static: Can only be equipped to mortals.
  //         CONFRONTATION: Remove 1 POWER from your reserve: gain 1 POWER on this character.
  linga: [null, confrontation([reserve(1)], [addPower(1, carrier)])],

  // SUDARSHANA CHAKRA — static (gods only, from the text); INFLUENCE: Destroy a drained mortal.
  sudarshana_chakra: [null, influence([], [{ type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true, zones: IN_PLAY }) }])],

  // ---- Summons ----

  // AKUPARA — INFLUENCE: This character can't be targeted by other characters' abilities.
  // Not encodable exactly: `untargetable` blocks every card and ability (yours and design cards too), the card only blocks other characters' abilities.

  // AKUPARA — INFLUENCE: For the rest of the turn, this character can't be targeted by other characters' abilities.
  akupara: [influence([], [{ type: 'rule', rule: { kind: 'shieldFromCharacters' }, target: carrier, duration: 'turn' }])],

  // HIRANYAKASHIPU — INFLUENCE: Destroy Hiranyakashipu: after the reorganization phase, reveal all oracles and discard events without effect.
  // (Duration 'permanent': the rule is consumed at the start of the next turn; 'turn' would end before it fires.)
  hiranyakashipu: [influence([destroyCost(self)], [{ type: 'rule', rule: { kind: 'revealAllNextTurn', discardEvents: true }, duration: 'permanent' }])],

  // VETALA — CONFRONTATION: Remove 1 POWER from an enemy character.
  vetala: [confrontation([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // YAKSHAS — INFLUENCE: Destroy Yakshas: after the reorganization phase, reveal all oracles.
  yakshas: [influence([destroyCost(self)], [{ type: 'rule', rule: { kind: 'revealAllNextTurn', discardEvents: false }, duration: 'permanent' }])],

  // ---- Design cards ----

  // CODES — INFLUENCE: Give the trait SUMMONER to a character permanently.
  codes: [influence([], [{ type: 'modify', addTraits: ['SUMMONER'], permanent: true, target: choose('Choose a character to become a SUMMONER', {}) }])],

  // DEATH OF MADHU AND KAITABHA — PORTAL. static: Your mortal characters cannot be destroyed.
  //   INFLUENCE: Put this card into play permanently in your pantheon.
  death_of_madhu_and_kaitabha: [null, influence([], [{ type: 'putIntoPlay' }])],

  // DIWALI — PORTAL. static: Your characters in play cannot be controlled by other players.
  //   INFLUENCE: Put this card into play permanently in your pantheon.
  diwali: [null, influence([], [{ type: 'putIntoPlay' }])],

  // HIRANYAGARBHA — INFLUENCE: Tire your resource: gain 2 POWER on your character.
  hiranyagarbha: [
    influence(
      [tire(choose('Choose your resource to tire', { who: 'you', kinds: ['resource'], zones: ['pantheon'] }))],
      [addPower(2, choose('Choose your character', { who: 'you' }))],
    ),
  ],

  // REINCARNATION — INFLUENCE: Your character copies the ability of a mortal in your discard pile.
  reincarnation: [
    influence(
      [],
      [
        {
          type: 'copyAbility',
          from: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true, hasAbility: true }),
          to: choose('Choose your character to copy it', { who: 'you' }),
        },
      ],
    ),
  ],

  // SONG OF SARASVATI — CONFRONTATION: Each player moves one of their characters to the pantheon.
  song_of_sarasvati: [
    confrontation([], [{ type: 'eachPlayer', effects: [{ type: 'moveToPantheon', target: choose('Choose one of your fighters to move to your pantheon', { who: 'you', zones: ['battlefield'] }) }] }], {
      movesFighters: true,
    }),
  ],

  // SURYA — CONFRONTATION: Move a drained character to the battlefield.
  surya: [confrontation([], [{ type: 'moveToBattlefield', target: choose('Choose a drained character to move to the battlefield', { drained: true, zones: ['pantheon'] }) }], { movesFighters: true })],

  // ---- Binder batch of 2026-12-10 ----

  // RISHIS — INFLUENCE: Tire your SEER: cancel an ability of a card (any card, until end of turn; always-on abilities stay).
  rishis: [
    influence(
      [tire(choose('Choose your SEER to tire', { who: 'you', traits: ['SEER'] }))],
      [
        {
          type: 'choice',
          prompt: 'Cancel an ability of…',
          labels: ['A card in play', "Your opponent's pantheon", 'Your pantheon'],
          branches: [
            [
              {
                type: 'silence',
                duration: 'turn',
                oneAbility: true,
                target: choose('Choose a card to cancel', { kinds: ['character', 'resource', 'equipment', 'action'], zones: IN_PLAY, hasAbility: true }),
              },
            ],
            [{ type: 'silence', duration: 'turn', oneAbility: true, target: { ref: 'enemyPantheon' } }],
            [{ type: 'silence', duration: 'turn', oneAbility: true, target: { ref: 'yourPantheon' } }],
          ],
        },
      ],
    ),
  ],

  // RUDRA'S ATTACK — INFLUENCE: The player who wins the next confrontation draws two cards.
  rudras_attack: [influence([], [{ type: 'rule', rule: { kind: 'winnerGets', draw: 2 }, duration: 'turn' }])],

  // VANARAS — CONFRONTATION: +2 STRENGTH to your unopposed character (only while the opponent has no fighters).
  vanaras: [
    confrontation([], [{ type: 'modify', attack: 2, target: choose('Choose your fighter', { who: 'you' }) }], {
      requires: { amount: { count: { who: 'enemy', zones: ['battlefield'] } }, atMost: 0 },
    }),
  ],

  // HOLI — PORTAL. static: Your characters in play belong to your mythology.
  //   INFLUENCE: Put this card into play permanently in your pantheon.
  holi: [null, influence([], [{ type: 'putIntoPlay' }])],

  // NIRVANA — ENVIRONMENT. CONFRONTATION: Gain 20 POWER.
  nirvana: [confrontation([], [gain(20)])],

  // TAMIL NADU — INFLUENCE: Tire your SEER: draw a card.
  tamil_nadu: [influence([tire(choose('Choose your SEER to tire', { who: 'you', traits: ['SEER'] }))], [{ type: 'draw', amount: 1 }])],

  // ---- Binder photo p6 of 2026-12-10 ----

  // INDRA — INFLUENCE: Give the GOD trait to a character (until end of turn; the user, 2026-12-10).
  indra: [influence([], [{ type: 'modify', addTraits: ['GOD'], target: choose('Choose a character to become a GOD', { zones: IN_PLAY }) }])],

  // NARADA — INFLUENCE: Look at the top card of a design deck (either player's); put it on the top or the bottom.
  narada: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Look at the top of…',
          labels: ['Your design deck', "Your opponent's design deck"],
          branches: [[{ type: 'peekDesignTop' }], [{ type: 'peekDesignTop', player: 'opponent' }]],
        },
      ],
    ),
  ],

  // AGASTYA — INFLUENCE: Look at 3 cards of a design deck (either player's, the top 3) and put them back in any order.
  agastya: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Reorder the top 3 cards of…',
          labels: ['Your design deck', "Your opponent's design deck"],
          branches: [[{ type: 'reorderDesignTop', amount: 3 }], [{ type: 'reorderDesignTop', amount: 3, player: 'opponent' }]],
        },
      ],
    ),
  ],

  // DURVASAS — INFLUENCE: Destroy a PORTAL.
  durvasas: [influence([], [{ type: 'destroy', target: choose('Choose a PORTAL to destroy', { kinds: ['action'], traits: ['PORTAL'], zones: ['pantheon'] }) }])],
};

/** Always-on abilities of these cards. */
export const HINDU_STATICS: Record<string, StaticAbility[]> = {
  // LOKA — Your characters can meditate in CONFRONTATION.
  loka: [{ type: 'meditateInConfrontation' }],
  // SHIVA — Can carry two weapons.
  shiva: [{ type: 'weaponSlots', amount: 2 }],
  // KALI — Can carry up to eight weapons.
  kali: [{ type: 'weaponSlots', amount: 8 }],
  // PRAJAPATI — Your hand limit increases by 1.
  prajapati: [{ type: 'handLimit', amount: 1 }],
  // LINGA — Can only be equipped to mortals.
  linga: [{ type: 'equipRestriction', mortal: true }],
  // DEATH OF MADHU AND KAITABHA — Your mortal characters cannot be destroyed.
  death_of_madhu_and_kaitabha: [{ type: 'indestructibleAura', filter: { mortal: true } }],
  // DIWALI — Your characters in play cannot be controlled by other players.
  diwali: [{ type: 'uncontrollable' }],
  // HOLI — Your characters in play belong to your mythology.
  holi: [{ type: 'ownMythology' }],
};
