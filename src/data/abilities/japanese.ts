import {
  addPower,
  all,
  ANY_KIND,
  carrier,
  choose,
  confrontation,
  destroyCost,
  discardCost,
  gain,
  IN_PLAY,
  influence,
  it,
  ORACLE_TOP,
  pay,
  payer,
  removePower,
  reserve,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

/**
 * Japanese abilities, aligned with each card's printed abilities.
 * null = not playable yet (CONFRONTATION, static, or waiting on a rules answer).
 */
export const JAPANESE: Record<string, CardAbilities> = {
  // TAKAMAGAHARA — INFLUENCE: Tire your Japanese character: it gains 1 POWER; remove 1 POWER from an enemy character.
  takamagahara: [
    influence(
      [tire(choose('Choose your Japanese character to tire', { who: 'you', mythology: 'japanese' }, 'it'))],
      [
        { type: 'addPower', amount: 1, target: it('it') },
        { type: 'removePower', amount: 1, target: choose('Choose an enemy character to lose 1 POWER', { who: 'enemy' }) },
      ],
    ),
  ],

  // AMATERASU — INFLUENCE: Remove 1 POWER from Amaterasu: gain 2 POWER.
  amaterasu: [influence([pay(1, self)], [{ type: 'gainReserve', player: 'you', amount: 2 }])],

  // TAKAMI-MUSUBI — INFLUENCE: Ready your Japanese character.
  takami_musubi: [influence([], [{ type: 'ready', target: choose('Choose your tired Japanese character', { who: 'you', mythology: 'japanese' }) }])],

  // KARASU TENGU — INFLUENCE: Remove 1 POWER from Karasu Tengu: remove 1 POWER from your opponent's reserve.
  karasu_tengu: [influence([pay(1, self)], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // MASAKADO — static cost reduction (later); INFLUENCE: Remove 1 POWER from Masakado: ready this character (even while tired).
  masakado: [null, influence([pay(1, self)], [{ type: 'ready', target: self }], { whileTired: true })],

  // KOITASHI — INFLUENCE: Give +1 POWER to your characters with the trait ASHIGARU.
  koitashi: [influence([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', traits: ['ASHIGARU'] }) }])],

  // SHITENNOJI TEMPLE — INFLUENCE: Tire Shitennoji Temple: gain 2 POWER.
  shitennoji_temple: [influence([tire(self)], [{ type: 'gainReserve', player: 'you', amount: 2 }])],

  // TEA HOUSE — INFLUENCE: Tire Tea House: gain 2 POWER on one of your characters.
  tea_house: [influence([tire(self)], [{ type: 'addPower', amount: 2, target: choose('Choose your character', { who: 'you' }) }])],

  // SILVER SPEAR — static ASHIGARU trait (later); INFLUENCE: Remove 2 POWER from this character: ready your character.
  silver_spear: [null, influence([pay(2, carrier)], [{ type: 'ready', target: choose('Choose your tired character', { who: 'you' }) }])],

  // YARI — INFLUENCE: Tire an equipment.
  yari: [influence([], [{ type: 'tire', target: choose('Choose an equipment to tire', { kinds: ['equipment'] }) }])],

  // TANABATA CLOAK — INFLUENCE: Give +1 MAX POWER (permanent) to this character.
  tanabata_cloak: [influence([], [{ type: 'modify', maxPower: 1, permanent: true, target: carrier }])],

  // AIR TALISMAN — static cost reduction (later); INFLUENCE: Ready a resource with cost 2 or less; you may use it again this turn.
  air_talisman: [
    null,
    influence([], [{ type: 'ready', resetUses: true, target: choose('Choose your tired resource (cost 2 or less)', { who: 'you', kinds: ['resource'], maxCost: 2 }) }]),
  ],

  // EARTH TALISMAN — static cost reduction (later); INFLUENCE: Give -1 STRENGTH to an enemy character.
  earth_talisman: [null, influence([], [{ type: 'modify', attack: -1, target: choose('Choose an enemy character to get -1 STRENGTH', { who: 'enemy' }) }])],

  // FIRE TALISMAN — static cost reduction (later); INFLUENCE: Choose an enemy character; remove 1 POWER from it.
  fire_talisman: [null, influence([], [{ type: 'removePower', amount: 1, target: choose('Choose an enemy character to lose 1 POWER', { who: 'enemy' }) }])],

  // KIRIN — INFLUENCE: Choose your mortal in an oracle and remove 1 POWER from your summoner: move the mortal to your pantheon.
  kirin: [
    influence(
      [{ type: 'select', target: choose('Choose your mortal in an oracle', { who: 'you', zones: ['oracle'], mortal: true }, 'mortal') }, pay(1, carrier)],
      [{ type: 'moveToPantheon', target: it('mortal') }],
    ),
  ],

  // AOSAGINOBI — INFLUENCE: Remove 1 POWER from your summoner: create a character with 2 STRENGTH and 2 POWER. Destroy it at the end of the turn.
  aosaginobi: [
    influence(
      [pay(1, carrier)],
      [{ type: 'createCharacter', token: { key: 'aosaginobi-flame', name: 'AOSAGINOBI FLAME', attack: 2, power: 2, maxPower: 2 }, destroyAtEndOfTurn: true }],
    ),
  ],

  // ---- Design cards (played from the hand) ----

  // MIRACULOUS HEALING — CONFRONTATION: Gain 1 POWER on your character.
  miraculous_healing: [confrontation([], [{ type: 'addPower', amount: 1, target: payer }])],

  // MITSUDOMOE — CONFRONTATION: Gain 2 POWER on your character and remove 2 POWER from an enemy character.
  mitsudomoe: [
    confrontation([], [
      { type: 'addPower', amount: 2, target: payer },
      { type: 'removePower', amount: 2, target: choose('Choose an enemy character', { who: 'enemy' }) },
    ]),
  ],

  // WEAKENING MIST — ENVIRONMENT, CONFRONTATION: Give -2 STRENGTH to each character on the battlefield.
  weakening_mist: [confrontation([], [{ type: 'modify', attack: -2, target: all({ who: 'any' }) }])],

  // ENFORCED PEACE — INFLUENCE: Remove 1 POWER from an enemy character.
  enforced_peace: [influence([], [{ type: 'removePower', amount: 1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // YARIJUTSU — CONFRONTATION: Your character with a weapon equipped gains 2 POWER.
  yarijutsu: [confrontation([], [{ type: 'addPower', amount: 2, target: payer }], { payer: { carries: 'weapon' } })],

  // INSPIRATION — CONFRONTATION: Your mortal character gains as much POWER as needed to reach its MAX POWER.
  inspiration: [confrontation([], [{ type: 'fillPower', target: payer }], { payer: { mortal: true } })],

  // SONG OF THE HEAVENS — CONFRONTATION: Tire your character: tire two enemy characters with equal or less MAX POWER.
  song_of_the_heavens: [
    confrontation(
      [tire(payer)],
      [
        { type: 'tire', target: choose('Choose an enemy to tire (1 of 2)', { who: 'enemy', maxPowerVs: { var: 'payer', cmp: 'le' } }, 'first') },
        { type: 'tire', target: choose('Choose an enemy to tire (2 of 2)', { who: 'enemy', maxPowerVs: { var: 'payer', cmp: 'le' }, not: ['first'] }) },
      ],
      { payer: { tired: false } },
    ),
  ],

  // SUSANOO'S BLESSING — CONFRONTATION: Your character with a summon equipped gains 2 POWER.
  susanoos_blessing: [confrontation([], [{ type: 'addPower', amount: 2, target: payer }], { payer: { carries: 'summon' } })],

  // OBSTACLES — INFLUENCE: Tire your god and choose an enemy character with less MAX POWER; it can't be assigned to the battlefield this turn.
  obstacles: [
    influence(
      [tire(choose('Choose your god to tire', { who: 'you', god: true }, 'god'))],
      [{ type: 'preventAssign', target: choose('Choose an enemy with less MAX POWER', { who: 'enemy', maxPowerVs: { var: 'god', cmp: 'lt' } }) }],
    ),
  ],

  // NAMAZU — ENVIRONMENT, CONFRONTATION: Tire your god: tire all characters with less MAX POWER.
  namazu: [
    confrontation(
      [tire(choose('Choose your god to tire', { who: 'you', god: true }, 'god'))],
      [{ type: 'tire', target: all({ who: 'any', maxPowerVs: { var: 'god', cmp: 'lt' } }) }],
    ),
  ],

  // BUTTERFLY AND WARRIOR — BATTLE, INFLUENCE: the player with more STRENGTH gains POWER equal to the margin (no reserve loss).
  butterfly_and_warrior: [influence([], [{ type: 'battleMode', mode: 'winnerGainsMargin' }])],

  // ---- Events (resolve when revealed) ----

  // HINAMATSURI — Gain 3 POWER.
  hinamatsuri: [reveal([{ type: 'gainReserve', player: 'you', amount: 3 }])],

  // ---- CONFRONTATION abilities (characters use them while fighting) ----

  // HACHIMAN — Destroy one of your mortals: destroy an enemy mortal.
  hachiman: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }))],
      [{ type: 'destroy', target: choose('Choose an enemy mortal to destroy', { who: 'enemy', mortal: true }) }],
    ),
  ],

  // AJI-SUKI-TAKA-HI-KONE — Tire Aji-suki-taka-hi-kone: tire two enemy characters.
  aji_suki_taka_hi_kone: [
    confrontation(
      [tire(self)],
      [
        { type: 'tire', target: choose('Choose an enemy to tire (1 of 2)', { who: 'enemy' }, 'first') },
        { type: 'tire', target: choose('Choose an enemy to tire (2 of 2)', { who: 'enemy', not: ['first'] }) },
      ],
    ),
  ],

  // AME-NO-MI-KURAMI — Remove 1 POWER from Ame-no-mi-Kurami: move an enemy back to its pantheon.
  ame_no_mi_kurami: [confrontation([pay(1, self)], [{ type: 'moveToPantheon', target: choose('Choose an enemy to send back', { who: 'enemy' }) }])],

  // AME-NO-OSHIDO-MIMI — Give -2 STRENGTH to an enemy character.
  ame_no_oshido_mimi: [confrontation([], [{ type: 'modify', attack: -2, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // SUSANOO — Remove 1 POWER from Susanoo: gain +1 STRENGTH. (Twice per turn.)
  susanoo: [confrontation([pay(1, self)], [{ type: 'modify', attack: 1, target: self }], { usesPerTurn: 2 })],

  // YASUTAKI — Remove 2 POWER from Yasutaki: gain 2 POWER on your Japanese character in an oracle.
  yasutaki: [
    confrontation(
      [pay(2, self)],
      [{ type: 'addPower', amount: 2, target: choose('Choose your Japanese character in an oracle', { who: 'you', zones: ['oracle'], mythology: 'japanese' }) }],
    ),
  ],

  // YOROI — Gain 1 POWER on this character.
  yoroi: [confrontation([], [{ type: 'addPower', amount: 1, target: carrier }])],

  // WATER TALISMAN — Remove 1 POWER from this character: you may use its ability again.
  water_talisman: [null, confrontation([pay(1, carrier)], [{ type: 'resetUses', target: carrier }])],

  // BAKE-KUJIRA — Remove 1 POWER from your summoner: tire an enemy character.
  bake_kujira: [confrontation([pay(1, carrier)], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy' }) }])],

  // ---- More Japanese cards ----

  // YOMI — Remove 2 POWER from your central reserve: remove 2 POWER from your opponent's reserve.
  yomi: [influence([reserve(2)], [{ type: 'loseReserve', player: 'opponent', amount: 2 }])],

  // AMENOUKIHASHI — Give an enemy character -1 MAX POWER permanently.
  amenoukihashi: [influence([], [{ type: 'modify', maxPower: -1, permanent: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // O-TENGU — Gain 1 POWER for each character in your army (maximum 5).
  o_tengu: [confrontation([], [gain({ count: { who: 'you', zones: ['battlefield'] }, max: 5 })])],

  // YAMA-UBA — Remove 2 POWER from your character: gain 2 POWER.
  yama_uba: [influence([pay(2, choose('Choose your character to pay 2 POWER', { who: 'you' }))], [gain(2)])],

  // SASUKE — If Sasuke was already on the battlefield this turn, move him to the battlefield.
  sasuke: [
    confrontation(
      [],
      [{ type: 'if', test: { card: self, filter: { foughtThisTurn: true, zones: ['pantheon'] } }, then: [{ type: 'moveToBattlefield', target: self }] }],
      { fromPantheon: true },
    ),
  ],

  // INARI — (static aura); Remove 1 POWER from Inari: create a "Kitsune Spirit" (1 STRENGTH, 2 MAX POWER, 1 POWER).
  inari: [null, influence([pay(1, self)], [{ type: 'createCharacter', token: { key: 'kitsune', name: 'KITSUNE SPIRIT', attack: 1, power: 1, maxPower: 2 } }])],

  // HOUOU — (static); Remove 1 POWER from an enemy character.
  houou: [null, confrontation([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // OTOHIME — Discard a card: draw two cards.
  otohime: [influence([discardCost()], [{ type: 'draw', amount: 2 }])],

  // JINJA TEMPLE — Tire Jinja Temple and discard a card: draw two cards.
  jinja_temple: [influence([tire(self), discardCost()], [{ type: 'draw', amount: 2 }])],

  // WABI-SABI — Tire: move 1 POWER from your reserve to your character, or from your character to your reserve.
  wabi_sabi: [
    influence(
      [tire(self)],
      [
        {
          type: 'choice',
          prompt: 'Wabi-sabi: move 1 POWER',
          labels: ['Reserve → your character', 'Your character → reserve'],
          branches: [
            [{ type: 'movePower', from: 'yourReserve', to: choose('Choose your character', { who: 'you' }), amount: 1 }],
            [{ type: 'movePower', from: choose('Choose your character', { who: 'you', minPower: 1 }), to: 'yourReserve', amount: 1 }],
          ],
        },
      ],
    ),
  ],

  // FISHERMEN — Tire Fishermen: remove 1 POWER from an opponent's reserve.
  fishermen: [influence([tire(self)], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // SHOGATSU — Gain 1 POWER on each of your characters in play.
  shogatsu: [reveal([addPower(1, all({ who: 'you', zones: IN_PLAY }))])],

  // OBON — Your character in play gains as much POWER as it needs to reach its MAX POWER.
  obon: [reveal([{ type: 'fillPower', target: choose('Choose your character in play', { who: 'you', zones: IN_PLAY }) }])],

  // ORIGAMI — Tire Origami: move 1 POWER from your opponent's reserve to an enemy character.
  origami: [influence([tire(self)], [{ type: 'movePower', from: 'opponentReserve', to: choose('Choose an enemy character', { who: 'enemy' }), amount: 1 }])],

  // BASAN — Tire your summoner: your opponent chooses whether to tire one of their gods or remove 2 POWER from it.
  basan: [
    confrontation(
      [tire(carrier)],
      [
        {
          type: 'choice',
          by: 'opponent',
          prompt: 'Basan: tire one of your gods, or remove 2 POWER from it?',
          labels: ['Tire a god', 'Remove 2 POWER from a god'],
          branches: [
            [{ type: 'tire', target: { choose: { who: 'enemy', god: true, zones: IN_PLAY }, prompt: 'Choose your god to tire', by: 'opponent' } }],
            [{ type: 'removePower', amount: 2, target: { choose: { who: 'enemy', god: true, zones: IN_PLAY }, prompt: 'Choose your god to lose 2 POWER', by: 'opponent' } }],
          ],
        },
      ],
    ),
  ],

  // BYAKKO — Copy the ability of an enemy character (the summoner gains it this turn).
  byakko: [confrontation([], [{ type: 'copyAbility', from: choose('Choose an enemy character to copy', { who: 'enemy', zones: IN_PLAY, hasAbility: true }), to: carrier }])],

  // NUE — Equip one of your characters with an enemy character's equipment.
  nue: [
    confrontation(
      [],
      [
        {
          type: 'stealEquipment',
          equipment: choose("Choose an enemy's equipment", { who: 'enemy', kinds: ['equipment'], zones: IN_PLAY }),
          to: choose('Choose your character to carry it', { who: 'you', zones: IN_PLAY }),
        },
      ],
    ),
  ],

  // RIVERS OF POWER — Remove up to 4 POWER from your characters: gain as much POWER as you removed.
  // Four picks of 1 POWER each; the same character can be picked again (stops early if nobody has POWER left).
  rivers_of_power: [
    confrontation(
      [],
      [{ type: 'distribute', remove: true, amount: 4, target: choose('Remove 1 POWER from your character', { who: 'you' }) }, gain({ removed: true })],
    ),
  ],

  // NEW ORACLE — Shuffle your discarded gods-deck cards; create a new oracle with them.
  new_oracle: [influence([], [{ type: 'newOracle', from: all({ who: 'you', zones: ['discard'], kinds: ['character', 'resource', 'event'] }) }])],

  // SOUND OF THE ODAIKO — No one can meditate this turn.
  sound_of_the_odaiko: [influence([], [{ type: 'rule', rule: { kind: 'noMeditate' }, duration: 'turn' }])],

  // ENLIGHTENMENT — If you have four talismans of different traits equipped, gain 20 POWER.
  enlightenment: [
    influence(
      [],
      [
        {
          type: 'if',
          test: { amount: { distinctTraits: { who: 'you', kinds: ['equipment'], zones: IN_PLAY }, among: ['AIR', 'EARTH', 'FIRE', 'WATER'] }, atLeast: 4 },
          then: [gain(20)],
        },
      ],
    ),
  ],

  // KONIBORI — Change a character's INFLUENCE abilities to CONFRONTATION (until end of turn).
  konibori: [influence([], [{ type: 'swapTiming', target: choose('Choose a character', { zones: IN_PLAY }) }])],

  // BHUTAS — Split one of your oracles into two.
  // Only while no card in your oracles has POWER on it (the user, 2026-12-10, same as Pandora's Box).
  bhutas: [
    influence([], [{ type: 'splitOracle', target: choose('Choose one of your oracles', { who: 'you', zones: ORACLE_TOP, kinds: ANY_KIND }) }], {
      requires: { amount: { count: { who: 'you', zones: ['oracle'], kinds: ['character', 'resource', 'equipment', 'action', 'event'], minPower: 1 } }, atMost: 0 },
    }),
  ],

  // ---- Binder batch of 2026-12-10 ----

  // AMIKIRI — INFLUENCE: Tire your summoner: choose an enemy character; it can't be assigned to the battlefield this turn.
  amikiri: [influence([tire(carrier)], [{ type: 'preventAssign', target: choose('Choose an enemy character', { who: 'enemy', zones: ['pantheon'] }) }])],

  // YATA NO KAGAMI — static: gods only. INFLUENCE: Remove up to 3 POWER (in total) from your ready characters; gain as much.
  yata_no_kagami: [
    null,
    influence(
      [],
      [
        { type: 'chooseNumber', prompt: 'Remove how much POWER (up to 3)?', min: 0, max: 3, into: 'x' },
        { type: 'distribute', remove: true, amount: { number: 'x' }, target: choose('Remove 1 POWER from your ready character', { who: 'you', tired: false }) },
        gain({ removed: true }),
      ],
    ),
  ],

  // KEIKO — CONFRONTATION: Gain 1 POWER for each armor equipped on your characters.
  keiko: [confrontation([], [gain({ count: { who: 'you', kinds: ['equipment'], slot: 'armor', zones: IN_PLAY } })])],

  // EXPULSION — CONFRONTATION: Move an enemy character to its pantheon.
  expulsion: [confrontation([], [{ type: 'moveToPantheon', target: choose('Choose an enemy fighter', { who: 'enemy' }) }], { movesFighters: true })],

  // OPEN GATES — CONFRONTATION: Move your character to your pantheon; your opponent may move one of theirs to their
  //   pantheon; if they don't, you gain 4 POWER.
  open_gates: [
    confrontation(
      [],
      [
        { type: 'moveToPantheon', target: payer },
        {
          type: 'if',
          test: { amount: { count: { who: 'enemy', zones: ['battlefield'] } }, atLeast: 1 },
          then: [
            {
              type: 'choice',
              by: 'opponent',
              prompt: 'Open Gates: move one of your fighters back, or your opponent gains 4 POWER',
              labels: ['Move one of my fighters back', 'Let them gain 4 POWER'],
              branches: [
                [{ type: 'moveToPantheon', target: { choose: { who: 'enemy', zones: ['battlefield'] }, prompt: 'Choose your fighter to move back', by: 'opponent' } }],
                [gain(4)],
              ],
            },
          ],
          else: [gain(4)],
        },
      ],
      { movesFighters: true },
    ),
  ],

  // RETURN TO THE ORIGIN — CONFRONTATION: Each player chooses their mortal on the battlefield, discards its equipment and
  //   makes a new oracle with it (it keeps its POWER). A player with no mortal there does nothing.
  return_to_the_origin: [
    confrontation(
      [],
      [{ type: 'eachPlayer', effects: [{ type: 'newOracle', from: choose('Choose your mortal to make a new oracle with', { who: 'you', zones: ['battlefield'], mortal: true }) }] }],
      { movesFighters: true },
    ),
  ],
};
