import {
  addPower,
  all,
  carrier,
  choose,
  confrontation,
  destroyCost,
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

/**
 * Greek abilities, aligned with each card's printed abilities.
 * null = a static ability (see statics.ts) or one handled by card data (discounts, gods only).
 */
export const GREEK: Record<string, CardAbilities> = {
  // OLYMPUS — Gain 1 POWER on one of your Greek characters and give it +1 STRENGTH.
  olympus: [
    confrontation(
      [],
      [
        addPower(1, choose('Choose your Greek character', { who: 'you', mythology: 'greek' }, 'it')),
        { type: 'modify', attack: 1, target: it('it') },
      ],
    ),
  ],

  // ATLANTIS — (static); Give +1 STRENGTH to your equipped weapons.
  atlantis: [null, influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', kinds: ['equipment'], slot: 'weapon', zones: IN_PLAY }) }])],

  // ZEUS — Tire an enemy character.
  zeus: [influence([], [{ type: 'tire', target: choose('Choose an enemy character to tire', { who: 'enemy' }) }])],

  // POSEIDON — Tire Poseidon: search your design deck for the Trident (he equips it, paying its cost). / Remove 1 POWER from an enemy.
  poseidon: [
    influence([tire(self)], [{ type: 'searchEquip', name: 'TRIDENT', target: self }]),
    confrontation([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))]),
  ],

  // HEPHAESTUS — Create a +1 STRENGTH / +1 MAX POWER weapon for your character. / Gain 1 POWER on a Smithy in your oracle.
  // Any of your characters without a weapon (a character carries 1 weapon, 1 armor and any number of other equipment).
  hephaestus: [
    influence(
      [],
      [
        {
          type: 'createEquipment',
          token: { key: 'forged-weapon', name: 'FORGED WEAPON', kind: 'equipment', slot: 'weapon', attack: 1, maxPower: 1 },
          target: choose('Choose your character without a weapon', { who: 'you', freeSlot: 'weapon' }),
        },
      ],
    ),
    influence([], [addPower(1, choose('Choose a Smithy in your oracle', { who: 'you', zones: ['oracle'], kinds: ['resource'], name: 'SMITHY' }))]),
  ],

  // HADES — Remove 1 POWER from Hades: create a spirit (1 STRENGTH / 2 MAX POWER) with 1 POWER on it.
  hades: [influence([pay(1, self)], [{ type: 'createCharacter', token: { key: 'spirit', name: 'SPIRIT', attack: 1, power: 1, maxPower: 2 } }])],

  // APOLLO — Give +1 STRENGTH to all your warriors.
  apollo: [confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['WARRIOR'] }) }])],

  // ARES — Give WARRIOR or HERO to one of your characters; permanent if it is Greek.
  ares: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Which trait?',
          labels: ['WARRIOR', 'HERO'],
          branches: ['WARRIOR', 'HERO'].map((trait) => [
            { type: 'modify' as const, addTraits: [trait], target: choose('Choose your character', { who: 'you' }, 'c') },
            {
              type: 'if' as const,
              test: { card: it('c'), filter: { mythology: 'greek' as const, zones: IN_PLAY } },
              then: [{ type: 'modify' as const, addTraits: [trait], permanent: true, target: it('c') }],
            },
          ]),
        },
      ],
    ),
  ],

  // MINOTAUR — Give -1 STRENGTH to two enemy characters.
  minotaur: [confrontation([], [{ type: 'modify', attack: -1, target: { choose: { who: 'enemy' }, prompt: 'Choose two enemy characters', min: 2, max: 2 } }])],

  // EROS — Remove 1 POWER from an enemy character.
  eros: [influence([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // ATHENA — Give +1 STRENGTH permanently to your Greek character.
  athena: [influence([], [{ type: 'modify', attack: 1, permanent: true, target: choose('Choose your Greek character', { who: 'you', mythology: 'greek' }) }])],

  // HERA — Remove 1 POWER from Hera: gain 2 POWER on a god in your oracle.
  hera: [influence([pay(1, self)], [addPower(2, choose('Choose a god in your oracle', { who: 'you', zones: ['oracle'], god: true }))])],

  // THESEUS — Remove all STRENGTH bonuses and penalties from a character.
  theseus: [confrontation([], [{ type: 'clearAttackChanges', which: 'all', target: choose('Choose a character', {}) }])],

  // PERSEUS — Remove 1 POWER from an enemy character.
  perseus: [confrontation([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // DIONYSUS — Gain 2 POWER on your mortal character.
  dionysus: [influence([], [addPower(2, choose('Choose your mortal', { who: 'you', mortal: true }))])],

  // PUK — Remove 1 POWER from Puk: take control of an enemy character until your next move (or until the battle resolves).
  puk: [confrontation([pay(1, self)], [{ type: 'takeControl', until: 'nextMove', target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // ULYSSES — Tire Ulysses: move your character from the pantheon to the battlefield.
  ulysses: [confrontation([tire(self)], [{ type: 'moveToBattlefield', target: choose('Choose your character in the pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // CHIRON — Give +1 STRENGTH to your characters with the trait HERO.
  chiron: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['HERO'] }) }])],

  // ORACLE OF DELPHI — Tire: gain 1 POWER on each of your characters on the battlefield.
  oracle_of_delphi: [confrontation([tire(self)], [addPower(1, all({ who: 'you', zones: ['battlefield'] }))])],

  // PHLEGETHON — Tire: give an enemy character -1 MAX POWER (permanent).
  phlegethon: [influence([tire(self)], [{ type: 'modify', maxPower: -1, permanent: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // LABYRINTH OF CRETE — Tire: remove 1 POWER from an enemy character.
  labyrinth_of_crete: [confrontation([tire(self)], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // THE PARTHENON — Tire and destroy an equipment on your character: gain POWER equal to its cost.
  the_parthenon: [
    influence(
      [tire(self), destroyCost(choose('Choose your equipment to destroy', { who: 'you', kinds: ['equipment'], zones: IN_PLAY }, 'eq'))],
      [gain({ stat: 'cost', of: it('eq') })],
    ),
  ],

  // THE PLAGUE OF ATHENS — Tire all resources in play.
  the_plague_of_athens: [reveal([{ type: 'tire', target: all({ kinds: ['resource'], zones: ['pantheon'] }) }])],

  // DEUCALION'S CATACLYSM — Give -1 STRENGTH to all characters in play until end of turn.
  deucalions_cataclysm: [reveal([{ type: 'modify', attack: -1, target: all({ zones: IN_PLAY }) }])],

  // PANATHENAEA — Tire two characters that belong to different mythologies.
  panathenaea: [
    reveal([
      { type: 'tire', target: choose('Choose a character to tire', { zones: IN_PLAY }, 'first') },
      {
        type: 'tire',
        target: choose('Choose a character of another mythology', { zones: IN_PLAY, otherMythologyThan: 'first', not: ['first'] }),
      },
    ]),
  ],

  // PEGASUS — (gods only); Remove 1 POWER from this character: move it to the battlefield.
  pegasus: [null, confrontation([pay(1, carrier)], [{ type: 'moveToBattlefield', target: carrier }], { fromPantheon: true })],

  // GOLDEN FLEECE — (gods only); Remove 1 POWER from this character: tire a resource.
  golden_fleece: [null, influence([pay(1, carrier)], [{ type: 'tire', target: choose('Choose a resource to tire', { kinds: ['resource'], zones: ['pantheon'] }) }])],

  // BOW OF ITHACA — (discount); Tire an enemy character.
  bow_of_ithaca: [null, confrontation([], [{ type: 'tire', target: choose('Choose an enemy character to tire', { who: 'enemy' }) }])],

  // APPLE OF DISCORD — Destroy this equipment: draw 2 cards.
  apple_of_discord: [influence([destroyCost(self)], [{ type: 'draw', amount: 2 }])],
  // STAFF OF HERMES — Gain 1 POWER for each weapon equipped on your characters.
  staff_of_hermes: [confrontation([], [gain({ count: { who: 'you', kinds: ['equipment'], slot: 'weapon', zones: IN_PLAY } })])],

  // THUNDERBOLT — Tire an enemy character with less MAX POWER than this character.
  thunderbolt: [
    confrontation([], [{ type: 'tire', target: choose('Choose a weaker enemy to tire', { who: 'enemy', maxPowerVs: { ref: 'carrier', cmp: 'lt' } }) }]),
  ],

  // CALLIOPE — Remove 1 POWER from your summoner: give +2 STRENGTH to your character.
  calliope: [influence([pay(1, carrier)], [{ type: 'modify', attack: 2, target: choose('Choose your character', { who: 'you' }) }])],

  // MELPOMENE — Remove 1 POWER from your summoner: ready your character.
  melpomene: [confrontation([pay(1, carrier)], [{ type: 'ready', target: choose('Choose your tired character', { who: 'you' }) }])],

  // CLIO — Gain 1 POWER on your character.
  clio: [confrontation([], [addPower(1, choose('Choose your character', { who: 'you' }))])],

  // THALIA — Move your character to the battlefield.
  thalia: [confrontation([], [{ type: 'moveToBattlefield', target: choose('Choose your character in the pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // EUTERPE — Give +1 STRENGTH and +1 POWER to a character with the trait HERO.
  euterpe: [
    influence(
      [],
      [{ type: 'modify', attack: 1, target: choose('Choose a HERO', { traits: ['HERO'] }, 'hero') }, addPower(1, it('hero'))],
    ),
  ],

  // MEDUSA'S HEAD — Drain an enemy character.
  medusas_head: [influence([], [{ type: 'drain', target: choose('Choose an enemy character to drain', { who: 'enemy' }) }])],

  // THE METAMORPHOSIS OF DAPHNE — Ready your character.
  the_metamorphosis_of_daphne: [confrontation([], [{ type: 'ready', target: payer }])],

  // THE SPHINX'S RIDDLE — Remove 1 POWER from a character in an oracle.
  the_sphinxs_riddle: [influence([], [removePower(1, choose('Choose a character in an oracle', { zones: ['oracle'] }))])],

  // THE TROJAN HORSE — This turn's battle resolves as in the rulebook.
  the_trojan_horse: [influence([], [{ type: 'battleMode', mode: 'normal' }])],

  // WALL OF ATHENS — Return a weapon from your discard pile to your hand.
  wall_of_athens: [influence([], [{ type: 'returnToHand', target: choose('Choose a weapon in your discard', { who: 'you', zones: ['designDiscard'], kinds: ['equipment'], slot: 'weapon' }) }])],

  // MOLY ANTIDOTE — Destroy a summon.
  moly_antidote: [influence([], [{ type: 'destroy', target: choose('Choose a summon to destroy', { kinds: ['equipment'], summon: true, zones: IN_PLAY }) }])],

  // SUMMER TORNADOES — Destroy all created characters.
  summer_tornadoes: [confrontation([], [{ type: 'destroy', target: all({ token: true, zones: IN_PLAY }) }])],

  // JASON'S SHIPS — Each action played this confrontation costs 1 POWER from one of your characters more.
  jasons_ships: [confrontation([], [{ type: 'rule', rule: { kind: 'actionTax', phase: 'confrontation', who: 'all', pay: 'character' }, duration: 'turn' }])],

  // ACHILLES' HEEL — Double the STRENGTH of one of your weapons; destroy it after the battle.
  achilles_heel: [
    confrontation(
      [],
      [
        {
          type: 'modify',
          attack: { stat: 'attack', of: it('w') },
          target: choose('Choose your weapon', { who: 'you', kinds: ['equipment'], slot: 'weapon', zones: IN_PLAY }, 'w'),
        },
        { type: 'destroyAfterBattle', target: it('w') },
      ],
    ),
  ],

  // ANDROMEDA'S RESCUE — Gain 2 POWER on a character in your oracle.
  andromedas_rescue: [confrontation([], [addPower(2, choose('Choose your character in an oracle', { who: 'you', zones: ['oracle'] }))])],

  // CHARON — Move a mortal from your discard pile to your pantheon.
  charon: [influence([], [{ type: 'moveToPantheon', target: choose('Choose a mortal in your discard', { who: 'you', zones: ['discard'], mortal: true }) }])],

  // GNOMON — Move your character to your pantheon: your character on the battlefield gains 1 POWER.
  gnomon: [
    confrontation(
      [{ type: 'moveToPantheon', target: choose('Choose your character to move back', { who: 'you' }, 'back') }],
      [addPower(1, choose('Choose your fighter', { who: 'you', not: ['back'] }))],
      { movesFighters: true },
    ),
  ],

  // HEROIC BREATH — Give +1 STRENGTH to all your characters on the battlefield.
  heroic_breath: [confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', zones: ['battlefield'] }) }])],

  // PHAETHON AND THE CHARIOT — Your summoner gains +1 STRENGTH for each summon on it.
  phaethon_and_the_chariot: [
    confrontation(
      [],
      [
        {
          type: 'modify',
          attack: { count: { kinds: ['equipment'], summon: true, on: it('s'), zones: IN_PLAY } },
          target: choose('Choose your summoner', { who: 'you', traits: ['SUMMONER'] }, 's'),
        },
      ],
    ),
  ],

  // THE BETRAYAL OF EPHIALTES — Move another player's character to the battlefield; that player picks the army.
  the_betrayal_of_ephialtes: [
    confrontation([], [{ type: 'moveToBattlefieldOwnerPicksArmy', target: choose("Choose another player's character", { who: 'enemy', zones: ['pantheon'] }) }], {
      movesFighters: true,
    }),
  ],

  // THE MUSIC OF ORPHEUS — This turn, characters that meditate gain +1 POWER.
  the_music_of_orpheus: [influence([], [{ type: 'rule', rule: { kind: 'meditateBonus', amount: 1 }, duration: 'turn' }])],

  // THE VENGEANCE OF THE ERINYES — Each player loses as much POWER as characters in their pantheon.
  the_vengeance_of_the_erinyes: [confrontation([], [{ type: 'loseReserve', player: 'each', amount: { count: { who: 'you', zones: ['pantheon'] } } }])],

  // WAR TACTICS — No effect in a 1-vs-1 game.
  war_tactics: [influence([], [], { unplayable: true })],

  // ---- Binder batch of 2026-12-10 ----

  // URANIA — CONFRONTATION: Remove 1 POWER from your summoner: gain 2 POWER.
  urania: [confrontation([pay(1, carrier)], [gain(2)])],

  // PANDORA'S BOX — INFLUENCE: Shuffle the cards left in your oracles and deal them face down into 5 new oracles.
  //   Only while no card in your oracles has POWER on it (the user, 2026-12-10).
  pandoras_box: [influence([], [{ type: 'rebuildOracles', count: 5 }], { requires: { amount: { count: { who: 'you', zones: ['oracle'], kinds: ['character', 'resource', 'equipment', 'action', 'event'], minPower: 1 } }, atMost: 0 } })],

  // ODYSSEY — CONFRONTATION: Each player must tire one of their characters on the battlefield.
  odyssey: [
    confrontation([], [{ type: 'eachPlayer', effects: [{ type: 'tire', target: choose('Choose your fighter to tire', { who: 'you', zones: ['battlefield'] }) }] }]),
  ],

  // SCROLL OF THE TITANS — CONFRONTATION: Increase or reduce the battle margin by 2 (it stops at a tie).
  scroll_of_the_titans: [
    confrontation(
      [],
      [
        {
          type: 'choice',
          prompt: 'Scroll of the Titans',
          labels: ['Margin +2', 'Margin −2'],
          branches: [
            [{ type: 'rule', rule: { kind: 'marginDelta', amount: 2 }, duration: 'turn' }],
            [{ type: 'rule', rule: { kind: 'marginDelta', amount: -2 }, duration: 'turn' }],
          ],
        },
      ],
    ),
  ],

  // ATHENA'S OWL — static: SEER. INFLUENCE: Cancel a pantheon's ability (until end of turn).
  athenas_owl: [
    null,
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Cancel the ability of…',
          labels: ["Your opponent's pantheon", 'Your pantheon'],
          branches: [[{ type: 'silence', target: { ref: 'enemyPantheon' }, duration: 'turn' }], [{ type: 'silence', target: { ref: 'yourPantheon' }, duration: 'turn' }]],
        },
      ],
    ),
  ],
};
