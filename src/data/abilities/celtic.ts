import type { StaticAbility } from '../../engine/effects/types';
import {
  addPower,
  all,
  ANY_KIND,
  carrier,
  choose,
  confrontation,
  destroyCost,
  drainCost,
  gain,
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
export const CELTIC: Record<string, CardAbilities> = {
  // ---- Characters ----

  // DANU — CONFRONTATION: Gain 1 POWER on your characters with the trait SUMMONER.
  danu: [confrontation([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', traits: ['SUMMONER'] }) }])],

  // LUGH — CONFRONTATION: Give +1 STRENGTH to all your characters with the trait HERO in your army.
  lugh: [confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['HERO'] }) }])],

  // BALOR — CONFRONTATION: Destroy a drained mortal.
  balor: [confrontation([], [{ type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true }) }])],

  // CERNUNNOS — INFLUENCE: Gain 1 POWER on a character with the trait CREATURE in your oracle.
  cernunnos: [influence([], [addPower(1, choose('Choose your CREATURE in an oracle', { who: 'you', zones: ['oracle'], traits: ['CREATURE'] }))])],

  // MORRIGAN — CONFRONTATION: Gain 2 POWER on your character.
  morrigan: [confrontation([], [addPower(2, choose('Choose your character', { who: 'you' }))])],

  // NUADA — CONFRONTATION: Double the STRENGTH of a weapon equipped on Nuada.
  nuada: [
    confrontation(
      [],
      [
        {
          type: 'modify',
          target: choose("Choose Nuada's weapon", { kinds: ['equipment'], slot: 'weapon', on: self }, 'weapon'),
          attack: { stat: 'attack', of: it('weapon') },
        },
      ],
    ),
  ],

  // ANKOU — INFLUENCE: Destroy your Celtic character: move your mortal from your discard pile to your pantheon.
  ankou: [
    influence(
      [destroyCost(choose('Choose your Celtic character to destroy', { who: 'you', mythology: 'celtic' }))],
      [{ type: 'moveToPantheon', target: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true }) }],
    ),
  ],

  // ARTHUR — INFLUENCE: Equip a weapon to Arthur without paying its cost.
  arthur: [
    influence([], [{ type: 'equipFrom', equipment: choose('Choose a weapon in your hand', { zones: ['hand'], kinds: ['equipment'], slot: 'weapon' }), to: self, free: true }]),
  ],

  // BRIGID — CONFRONTATION: If you win the confrontation, gain POWER equal to half the margin of victory.
  brigid: [confrontation([], [{ type: 'rule', rule: { kind: 'winHalfMargin' }, duration: 'turn' }])],

  // CU CHULAINN — CONFRONTATION: Give +1 STRENGTH to Cú Chulainn for each tired character on the battlefield.
  cu_chulainn: [confrontation([], [{ type: 'modify', attack: { count: { who: 'any', zones: ['battlefield'], tired: true } }, target: self }])],

  // DIANCECHT — INFLUENCE: Change a resource's ability from INFLUENCE to CONFRONTATION.
  diancecht: [influence([], [{ type: 'swapTiming', target: choose('Choose a resource', { kinds: ['resource'], zones: ['pantheon'], hasAbility: true }) }])],

  // EPONA — CONFRONTATION: Remove all STRENGTH bonuses from a character.
  epona: [confrontation([], [{ type: 'clearAttackChanges', which: 'bonuses', target: choose('Choose a character', {}) }])],

  // GUTTUATR — INFLUENCE: Destroy your mortal: give +3 STRENGTH to Guttuatr.
  guttuatr: [influence([destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true, not: ['self'] }))], [{ type: 'modify', attack: 3, target: self }])],

  // GWYDION — CONFRONTATION: Gain 1 POWER for each summoner in your army.
  gwydion: [confrontation([], [gain({ count: { who: 'you', traits: ['SUMMONER'] } })])],

  // LANCELOT — INFLUENCE: Gain 1 POWER on Lancelot.
  lancelot: [influence([], [addPower(1, self)])],

  // MERLIN — CONFRONTATION: Draw a card.
  merlin: [confrontation([], [{ type: 'draw', amount: 1 }])],

  // ANGUS — INFLUENCE: No action can target Angus.
  angus: [influence([], [{ type: 'untargetable', target: self }])],

  // FINN MCCOOL — INFLUENCE: Change a pantheon's ability from INFLUENCE to CONFRONTATION.
  finn_mccool: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Which pantheon?',
          labels: ['Your pantheon', "Your opponent's pantheon"],
          branches: [[{ type: 'swapTiming', target: { ref: 'yourPantheon' } }], [{ type: 'swapTiming', target: { ref: 'enemyPantheon' } }]],
        },
      ],
    ),
  ],

  // MANANNAN — CONFRONTATION: Give -1 STRENGTH to an enemy character.
  manannan: [confrontation([], [{ type: 'modify', attack: -1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // TRISTAN — CONFRONTATION: Reduce the margin of victory by 1.
  tristan: [confrontation([], [{ type: 'rule', rule: { kind: 'marginDelta', amount: -1 }, duration: 'turn' }])],

  // CATHBAD — CONFRONTATION: Tire Cathbad: give +1 STRENGTH to your druids.
  cathbad: [confrontation([tire(self)], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['DRUID'] }) }])],

  // ---- Resources ----

  // CROMLECH — INFLUENCE: Tire Cromlech: if this ability has not been used this turn, you become the starting player.
  // (Read as: once per turn, like every ability.)
  cromlech: [influence([tire(self)], [{ type: 'becomeActive' }])],

  // FOREST OF NEVET — INFLUENCE: Tire Forest of Nevet: gain 1 POWER on your summoner.
  forest_of_nevet: [influence([tire(self)], [addPower(1, choose('Choose your summoner', { who: 'you', traits: ['SUMMONER'] }))])],

  // GIANT'S CAUSEWAY — static: Costs 1 POWER more for Asgard (read from the text).
  //   INFLUENCE: Tire Giant's Causeway: gain 1 POWER on a god with cost higher than 5 in your oracle.
  giants_causeway: [null, influence([tire(self)], [addPower(1, choose('Choose your god (cost 6+) in an oracle', { who: 'you', zones: ['oracle'], god: true, minCost: 6 }))])],

  // HADRIAN'S WALL — CONFRONTATION: Tire Hadrian's Wall: gain 1 POWER on one or two characters in your pantheon.
  hadrians_wall: [
    confrontation(
      [tire(self)],
      [{ type: 'addPower', amount: 1, target: { choose: { who: 'you', zones: ['pantheon'] }, prompt: 'Choose one or two characters in your pantheon', min: 1, max: 2 } }],
    ),
  ],

  // LIA FAIL — INFLUENCE: Tire Lia Fail: give +2 STRENGTH and 1 POWER to your character.
  lia_fail: [
    influence(
      [tire(self)],
      [
        { type: 'modify', attack: 2, target: choose('Choose your character', { who: 'you' }, 'c') },
        addPower(1, it('c')),
      ],
    ),
  ],

  // NEMETON — INFLUENCE: Create a character with the traits DRUID and SUMMONER (0 STRENGTH / 0 cost / 2 MAX POWER).
  // (No "Tire" printed: once per turn. The token enters with 0 POWER.)
  nemeton: [
    influence([], [{ type: 'createCharacter', token: { key: 'nemeton-druid', name: 'DRUID', attack: 0, power: 0, maxPower: 2, cost: 0, traits: ['DRUID', 'SUMMONER'] } }]),
  ],

  // TWYN PATH — INFLUENCE: Tire Twyn Path: change a resource's abilities from INFLUENCE to CONFRONTATION.
  twyn_path: [influence([tire(self)], [{ type: 'swapTiming', target: choose('Choose a resource', { kinds: ['resource'], zones: ['pantheon'], hasAbility: true }) }])],

  // ---- Events ----

  // BELTANE — Change the abilities of all resources from INFLUENCE to CONFRONTATION until end of turn.
  beltane: [reveal([{ type: 'rule', rule: { kind: 'swapKinds', kinds: ['resource'] }, duration: 'turn' }])],

  // LUGHNASADH — Discard all festivals without effect until the end of the next TRANSFER phase.
  lughnasadh: [reveal([{ type: 'rule', rule: { kind: 'festivalsCancelled' }, duration: 'untilYourNextInfluence' }])],

  // ---- Equipment ----

  // BEAR CLOAK — static: This character has the trait CREATURE.
  bear_cloak: [null],

  // GAE BOLG — CONFRONTATION: Remove up to 2 POWER from an oracle.
  gae_bolg: [
    confrontation(
      [],
      [
        { type: 'chooseNumber', prompt: 'How much POWER to remove?', min: 0, max: 2, into: 'n' },
        { type: 'removePower', amount: { number: 'n' }, target: choose('Choose a card in an oracle', { who: 'any', zones: ['oracle'], kinds: ANY_KIND }) },
      ],
    ),
  ],

  // JAVELIN — static: Can only be used from the pantheon.
  //   CONFRONTATION: Remove 1 POWER from an enemy character.
  javelin: [null, confrontation([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))], { fromPantheon: true })],

  // MAGIC CAULDRON — static: Costs 1 POWER less for DRUIDs (read from the text).
  //   INFLUENCE: Tire this character: give +2 STRENGTH to your character.
  magic_cauldron: [null, influence([tire(carrier)], [{ type: 'modify', attack: 2, target: choose('Choose your character', { who: 'you' }) }])],

  // SHIELD — static: This character's other equipment cannot be tired or destroyed.
  shield: [null],

  // SPEAR OF LUGH — static: Can only be equipped to a god (read from the text).
  //   CONFRONTATION: Tire or ready a character.
  spear_of_lugh: [
    null,
    confrontation(
      [],
      [
        {
          type: 'choice',
          prompt: 'Tire or ready a character?',
          labels: ['Tire', 'Ready'],
          branches: [
            [{ type: 'tire', target: choose('Choose a character to tire', {}) }],
            [{ type: 'ready', target: choose('Choose a character to ready', {}) }],
          ],
        },
      ],
    ),
  ],

  // ---- Summons ----

  // DRUIDIC RITUAL — CONFRONTATION: Destroy your mortal: draw a card.
  druidic_ritual: [confrontation([destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }))], [{ type: 'draw', amount: 1 }])],

  // FAVOUR OF THE UNDINES — INFLUENCE: Look at the top card of an unrevealed oracle; you may put it at the bottom of that oracle.
  favour_of_the_undines: [influence([], [{ type: 'peekOracle', mayBottom: true, target: choose('Choose an unrevealed oracle', { who: 'any', zones: ['oracleHidden'], kinds: ANY_KIND }) }])],

  // GEASA — INFLUENCE: Give +1 STRENGTH to a weapon.
  geasa: [influence([], [{ type: 'modify', attack: 1, target: choose('Choose a weapon', { kinds: ['equipment'], slot: 'weapon' }) }])],

  // MISTLETOE RITE — INFLUENCE: Give -1 MAX POWER permanently to this summoner (minimum 0): give +1 STRENGTH permanently to a god.
  // (The summoner needs at least 1 MAX POWER to pay.)
  mistletoe_rite: [
    influence(
      [],
      [
        {
          type: 'if',
          test: { amount: { stat: 'maxPower', of: carrier }, atLeast: 1 },
          then: [
            { type: 'modify', maxPower: -1, permanent: true, target: carrier },
            { type: 'modify', attack: 1, permanent: true, target: choose('Choose a god', { god: true }) },
          ],
        },
      ],
    ),
  ],

  // QUEIMADA — INFLUENCE: Remove a trait from an enemy character.
  queimada: [influence([], [{ type: 'removeTrait', target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // ---- Design cards (played from the hand) ----

  // ARD RI — CONFRONTATION: Each player gains 2 POWER on a character in the confrontation.
  ard_ri: [confrontation([], [{ type: 'eachPlayer', effects: [addPower(2, choose('Choose your character in the confrontation', { who: 'you' }))] }])],

  // ARTHUR'S HONOUR — INFLUENCE: Give +1 STRENGTH permanently and the trait KNIGHT to your character.
  arthurs_honour: [influence([], [{ type: 'modify', attack: 1, addTraits: ['KNIGHT'], permanent: true, target: choose('Choose your character', { who: 'you' }) }])],

  // BALOR'S GAZE — CONFRONTATION: Tire a character with 0 MAX POWER.
  balors_gaze: [confrontation([], [{ type: 'tire', target: choose('Choose a character with 0 MAX POWER', { maxMaxPower: 0 }) }])],

  // BANSHEE HOWL — INFLUENCE: Remove 2 POWER from a character with the trait GOD.
  banshee_howl: [influence([], [removePower(2, choose('Choose a god', { god: true }))])],

  // BATTLE FRENZY — CONFRONTATION: Give +3 STRENGTH to your tired character.
  battle_frenzy: [confrontation([], [{ type: 'modify', attack: 3, target: payer }], { payer: { tired: true } })],

  // BLESSING OF THE MATRONAE — CONFRONTATION: Remove 1 POWER from your mortal: gain 2 POWER on your God.
  blessing_of_the_matronae: [confrontation([pay(1, choose('Choose your mortal', { who: 'you', mortal: true }))], [addPower(2, payer)], { payer: { god: true } })],

  // BLOOD CAULDRON — INFLUENCE: Remove 1 POWER from two characters of different mythologies.
  blood_cauldron: [
    influence(
      [],
      [
        removePower(1, choose('Choose a character (1 of 2)', {}, 'first')),
        removePower(1, choose('Choose a character of another mythology (2 of 2)', { otherMythologyThan: 'first', not: ['first'] })),
      ],
    ),
  ],

  // CHALLENGE OF THE CYTHARUL — CONFRONTATION: Gain POWER equal to your discarded mortals (maximum 3).
  challenge_of_the_cytharul: [confrontation([], [gain({ count: { who: 'you', zones: ['discard'], mortal: true }, max: 3 })])],

  // CONCHOBAR'S DECISION — CONFRONTATION: Give 1 POWER to all your characters in your pantheon.
  conchobars_decision: [confrontation([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', zones: ['pantheon'] }) }])],

  // CREDNE'S HEALING — CONFRONTATION: Equip a weapon on your character from your discard pile.
  crednes_healing: [
    confrontation(
      [],
      [{ type: 'equipFrom', equipment: choose('Choose a weapon in your discard', { who: 'you', zones: ['designDiscard'], kinds: ['equipment'], slot: 'weapon' }), to: payer }],
      { payer: { freeSlot: 'weapon' } },
    ),
  ],

  // DOCTRINE OF THE SOUL — PORTAL. static: Your summoners with at least one summon equipped gain +1 STRENGTH.
  //   INFLUENCE: Put this card into play permanently in your pantheon.
  doctrine_of_the_soul: [null, influence([], [{ type: 'putIntoPlay' }])],

  // DRUIDIC COUNSEL — CONFRONTATION: Drain your summoner: redistribute the removed POWER among your characters.
  druidic_counsel: [
    confrontation(
      [drainCost(choose('Choose your summoner to drain', { who: 'you', traits: ['SUMMONER'] }))],
      [{ type: 'distribute', amount: { removed: true }, target: choose('Give 1 POWER to your character', { who: 'you' }) }],
    ),
  ],

  // IBAR AIBAR — CONFRONTATION: Destroy a summon on the battlefield or in a pantheon.
  ibar_aibar: [confrontation([], [{ type: 'destroy', target: choose('Choose a summon to destroy', { kinds: ['equipment'], summon: true, zones: IN_PLAY }) }])],

  // KNIGHT OF CORNWALL — CONFRONTATION: Tire your character in your pantheon: choose an enemy resource; it won't ready in the next reorganization phase.
  knight_of_cornwall: [
    confrontation(
      [tire(choose('Choose your character in your pantheon to tire', { who: 'you', zones: ['pantheon'] }))],
      [{ type: 'mark', as: 'noReady', target: choose('Choose an enemy resource', { who: 'enemy', kinds: ['resource'], zones: ['pantheon'] }) }],
    ),
  ],

  // LADY OF THE LAKE — CONFRONTATION: Create a weapon (+1 STRENGTH / +0 MAX POWER / 0 cost) and equip it to a character of your mythology.
  lady_of_the_lake: [
    confrontation(
      [],
      [
        {
          type: 'createEquipment',
          token: { key: 'lady-of-the-lake-weapon', name: 'WEAPON OF THE LAKE', kind: 'equipment', slot: 'weapon', attack: 1, maxPower: 0 },
          target: choose('Choose your character of your mythology', { who: 'you', yourMythology: true, freeSlot: 'weapon' }),
        },
      ],
    ),
  ],

  // LAUGHTER OF THE WOODS — CONFRONTATION: Use the ability of a character in your pantheon as if it were on the battlefield.
  laughter_of_the_woods: [
    confrontation([], [
      {
        type: 'borrowAbility',
        from: choose('Choose a character in your pantheon', { who: 'you', zones: ['pantheon'], hasAbility: true }),
        timing: 'confrontation',
        ownUse: true,
      },
    ]),
  ],

  // LUNAR CALENDAR — INFLUENCE: Change the abilities of all equipment from INFLUENCE to CONFRONTATION.
  lunar_calendar: [influence([], [{ type: 'rule', rule: { kind: 'swapKinds', kinds: ['equipment'] }, duration: 'turn' }])],

  // OGHAM SCRIPT — INFLUENCE: Play a removed ability of one of your cards.
  ogham_script: [
    influence([], [{ type: 'useRemovedAbility', from: choose('Choose your card with a removed ability', { who: 'you', zones: IN_PLAY, kinds: ['character', 'resource', 'equipment'], hasRemoved: true }) }]),
  ],

  // OISIN'S CURSE — CONFRONTATION: Choose a character with 0 MAX POWER: its STRENGTH doesn't count in this resolution.
  oisins_curse: [
    confrontation(
      [{ type: 'select', target: choose('Choose a character with 0 MAX POWER', { maxMaxPower: 0 }, 'c') }],
      [{ type: 'mark', as: 'noAttack', target: it('c') }],
    ),
  ],

  // SICKLE AND LAUREL — INFLUENCE: Your opponents discard a card from their hand if possible.
  sickle_and_laurel: [influence([], [{ type: 'discardChosen', player: 'opponent', amount: 1 }])],

  // TALES OF THE ELDERS — CONFRONTATION: Tire two enemy characters of different mythologies.
  tales_of_the_elders: [
    confrontation(
      [],
      [
        { type: 'tire', target: choose('Choose an enemy to tire (1 of 2)', { who: 'enemy' }, 'first') },
        { type: 'tire', target: choose('Choose an enemy of another mythology to tire (2 of 2)', { who: 'enemy', otherMythologyThan: 'first', not: ['first'] }) },
      ],
    ),
  ],

  // TRANSFORMATION — INFLUENCE: Choose a character in an oracle or pantheon: change its mythology to another one in the game.
  transformation: [
    influence(
      [{ type: 'select', target: choose('Choose a character in an oracle or pantheon', { zones: ['oracle', 'pantheon'] }, 'c') }],
      [{ type: 'changeMythology', target: it('c') }],
    ),
  ],

  // VOYAGE OF BRENDAN — CONFRONTATION: Immediately play two consecutive actions.
  voyage_of_brendan: [confrontation([], [{ type: 'extraActions', amount: 2 }])],

  // WAR PAINT — CONFRONTATION: Tire your mortal: tire an enemy mortal.
  war_paint: [
    confrontation(
      [tire(choose('Choose your mortal to tire', { who: 'you', mortal: true }))],
      [{ type: 'tire', target: choose('Choose an enemy mortal to tire', { who: 'enemy', mortal: true }) }],
    ),
  ],

  // WICKER MAN — INFLUENCE: Cancel a character's ability (like Plague of Frogs).
  wicker_man: [influence([], [{ type: 'silence', duration: 'turn', oneAbility: true, target: choose('Choose a character to cancel', { zones: IN_PLAY, hasAbility: true }) }])],

  // ---- Binder batch of 2026-12-10 ----

  // SWORD OF THE MOON — static: only a GOD or a KING. INFLUENCE: Reduce this character's assignment cost by 1 POWER.
  sword_of_the_moon: [null, influence([], [{ type: 'rule', rule: { kind: 'cardAssignCost', amount: -1 }, duration: 'turn', target: carrier }])],

  // FOMORIAN TYRANNY — INFLUENCE: The player who wins the next confrontation gains 2 POWER and removes 2 POWER from their opponent.
  fomorian_tyranny: [influence([], [{ type: 'rule', rule: { kind: 'winnerGets', gain: 2, loserLoses: 2 }, duration: 'turn' }])],

  // ADDANC — CONFRONTATION: Remove 1 POWER from an opponent's reserve; put 1 POWER on your face-up oracle card.
  addanc: [
    confrontation(
      [],
      [
        { type: 'loseReserve', player: 'opponent', amount: 1 },
        addPower(1, choose('Choose your face-up oracle card', { who: 'you', zones: ['oracle'], kinds: ANY_KIND })),
      ],
    ),
  ],

  // JACK — INFLUENCE: Permanently copy a trait onto one of your characters, or permanently remove a trait from a character in play.
  jack: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Jack',
          labels: ['Copy a trait onto your character', 'Remove a trait from a character'],
          branches: [
            [
              {
                type: 'copyTrait',
                from: choose('Choose a card to copy a trait from', { kinds: ['character', 'resource', 'equipment', 'action'], zones: IN_PLAY }),
                target: choose('Choose your character', { who: 'you' }),
              },
            ],
            [{ type: 'removeTrait', permanent: true, target: choose('Choose a character to lose a trait', { zones: IN_PLAY }) }],
          ],
        },
      ],
    ),
  ],

  // IMBOLC — FESTIVAL: Draw a card.
  imbolc: [reveal([{ type: 'draw', amount: 1 }])],

  // SAMHAIN — FESTIVAL: Move a mortal with cost less than 5 from your discard pile to your pantheon.
  samhain: [
    reveal([{ type: 'moveToPantheon', target: choose('Choose a mortal (cost 4 or less) in your discard', { who: 'you', zones: ['discard'], mortal: true, maxCost: 4 }) }]),
  ],
};

/** Always-on abilities of these cards. */
export const CELTIC_STATICS: Record<string, StaticAbility[]> = {
  // BEAR CLOAK — This character has the trait CREATURE.
  bear_cloak: [{ type: 'grantTraits', traits: ['CREATURE'] }],
  // JAVELIN — Can only be used from the pantheon.
  javelin: [{ type: 'onlyFromPantheon' }],
  // SHIELD — This character's other equipment cannot be tired or destroyed.
  shield: [{ type: 'shieldOthers' }],
  // DOCTRINE OF THE SOUL — Your summoners with at least one summon equipped gain +1 STRENGTH.
  doctrine_of_the_soul: [{ type: 'aura', traits: ['SUMMONER'], carriesSummon: true, attack: 1 }],
  // SWORD OF THE MOON — Can only be equipped to a GOD or a KING.
  sword_of_the_moon: [{ type: 'equipRestriction', traits: ['GOD', 'GODDESS', 'KING', 'QUEEN'] }],
};
