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
  JT001: [
    influence(
      [tire(choose('Choose your Japanese character to tire', { who: 'you', mythology: 'japanese' }, 'it'))],
      [
        { type: 'addPower', amount: 1, target: it('it') },
        { type: 'removePower', amount: 1, target: choose('Choose an enemy character to lose 1 POWER', { who: 'enemy' }) },
      ],
    ),
  ],

  // AMATERASU — INFLUENCE: Remove 1 POWER from Amaterasu: gain 2 POWER.
  JC001: [influence([pay(1, self)], [{ type: 'gainReserve', player: 'you', amount: 2 }])],

  // TAKAMI-MUSUBI — INFLUENCE: Ready your Japanese character.
  JC006: [influence([], [{ type: 'ready', target: choose('Choose your tired Japanese character', { who: 'you', mythology: 'japanese', tired: true }) }])],

  // KARASU TENGU — INFLUENCE: Remove 1 POWER from Karasu Tengu: remove 1 POWER from your opponent's reserve.
  JC009: [influence([pay(1, self)], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // MASAKADO — static cost reduction (later); INFLUENCE: Remove 1 POWER from Masakado: ready this character (even while tired).
  JC017: [null, influence([pay(1, self)], [{ type: 'ready', target: self }], { whileTired: true })],

  // KOITASHI — INFLUENCE: Give +1 POWER to your characters with the trait ASHIGARU.
  JC018: [influence([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', traits: ['ASHIGARU'] }) }])],

  // SHITENNOJI TEMPLE — INFLUENCE: Tire Shitennoji Temple: gain 2 POWER.
  JR002: [influence([tire(self)], [{ type: 'gainReserve', player: 'you', amount: 2 }])],

  // TEA HOUSE — INFLUENCE: Tire Tea House: gain 2 POWER on one of your characters.
  JR004: [influence([tire(self)], [{ type: 'addPower', amount: 2, target: choose('Choose your character', { who: 'you' }) }])],

  // SILVER SPEAR — static ASHIGARU trait (later); INFLUENCE: Remove 2 POWER from this character: ready your character.
  JQ003: [null, influence([pay(2, carrier)], [{ type: 'ready', target: choose('Choose your tired character', { who: 'you', tired: true }) }])],

  // YARI — INFLUENCE: Tire an equipment.
  JQ004: [influence([], [{ type: 'tire', target: choose('Choose an equipment to tire', { kinds: ['equipment'], tired: false }) }])],

  // TANABATA CLOAK — INFLUENCE: Give +1 MAX POWER (permanent) to this character.
  JQ005: [influence([], [{ type: 'modify', maxPower: 1, permanent: true, target: carrier }])],

  // AIR TALISMAN — static cost reduction (later); INFLUENCE: Ready a resource with cost 2 or less; you may use it again this turn.
  JQ006: [
    null,
    influence([], [{ type: 'ready', resetUses: true, target: choose('Choose your tired resource (cost 2 or less)', { who: 'you', kinds: ['resource'], maxCost: 2, tired: true }) }]),
  ],

  // EARTH TALISMAN — static cost reduction (later); INFLUENCE: Give -1 STRENGTH to an enemy character.
  JQ007: [null, influence([], [{ type: 'modify', attack: -1, target: choose('Choose an enemy character to get -1 STRENGTH', { who: 'enemy' }) }])],

  // FIRE TALISMAN — static cost reduction (later); INFLUENCE: Choose an enemy character; remove 1 POWER from it.
  JQ008: [null, influence([], [{ type: 'removePower', amount: 1, target: choose('Choose an enemy character to lose 1 POWER', { who: 'enemy' }) }])],

  // KIRIN — INFLUENCE: Choose your mortal in an oracle and remove 1 POWER from your summoner: move the mortal to your pantheon.
  JS001: [
    influence(
      [{ type: 'select', target: choose('Choose your mortal in an oracle', { who: 'you', zones: ['oracle'], mortal: true }, 'mortal') }, pay(1, carrier)],
      [{ type: 'moveToPantheon', target: it('mortal') }],
    ),
  ],

  // AOSAGINOBI — INFLUENCE: Remove 1 POWER from your summoner: create a character with 2 STRENGTH and 2 POWER. Destroy it at the end of the turn.
  JS004: [
    influence(
      [pay(1, carrier)],
      [{ type: 'createCharacter', token: { key: 'aosaginobi-flame', name: 'AOSAGINOBI FLAME', attack: 2, power: 2, maxPower: 2 }, destroyAtEndOfTurn: true }],
    ),
  ],

  // ---- Design cards (played from the hand) ----

  // MIRACULOUS HEALING — CONFRONTATION: Gain 1 POWER on your character.
  JA001: [confrontation([], [{ type: 'addPower', amount: 1, target: payer }])],

  // MITSUDOMOE — CONFRONTATION: Gain 2 POWER on your character and remove 2 POWER from an enemy character.
  JA002: [
    confrontation([], [
      { type: 'addPower', amount: 2, target: payer },
      { type: 'removePower', amount: 2, target: choose('Choose an enemy character', { who: 'enemy' }) },
    ]),
  ],

  // WEAKENING MIST — ENVIRONMENT, CONFRONTATION: Give -2 STRENGTH to each character on the battlefield.
  JA004: [confrontation([], [{ type: 'modify', attack: -2, target: all({ who: 'any' }) }])],

  // ENFORCED PEACE — INFLUENCE: Remove 1 POWER from an enemy character.
  JA016: [influence([], [{ type: 'removePower', amount: 1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // YARIJUTSU — CONFRONTATION: Your character with a weapon equipped gains 2 POWER.
  JA010: [confrontation([], [{ type: 'addPower', amount: 2, target: payer }], { payer: { carries: 'weapon' } })],

  // INSPIRATION — CONFRONTATION: Your mortal character gains as much POWER as needed to reach its MAX POWER.
  JA017: [confrontation([], [{ type: 'fillPower', target: payer }], { payer: { mortal: true } })],

  // SONG OF THE HEAVENS — CONFRONTATION: Tire your character: tire two enemy characters with equal or less MAX POWER.
  JA012: [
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
  JA013: [confrontation([], [{ type: 'addPower', amount: 2, target: payer }], { payer: { carries: 'summon' } })],

  // OBSTACLES — INFLUENCE: Tire your god and choose an enemy character with less MAX POWER; it can't be assigned to the battlefield this turn.
  JA005: [
    influence(
      [tire(choose('Choose your god to tire', { who: 'you', god: true }, 'god'))],
      [{ type: 'preventAssign', target: choose('Choose an enemy with less MAX POWER', { who: 'enemy', maxPowerVs: { var: 'god', cmp: 'lt' } }) }],
    ),
  ],

  // NAMAZU — ENVIRONMENT, CONFRONTATION: Tire your god: tire all characters with less MAX POWER.
  JA003: [
    confrontation(
      [tire(choose('Choose your god to tire', { who: 'you', god: true }, 'god'))],
      [{ type: 'tire', target: all({ who: 'any', maxPowerVs: { var: 'god', cmp: 'lt' } }) }],
    ),
  ],

  // BUTTERFLY AND WARRIOR — BATTLE, INFLUENCE: the player with more STRENGTH gains POWER equal to the margin (no reserve loss).
  JA015: [influence([], [{ type: 'battleMode', mode: 'winnerGainsMargin' }])],

  // ---- Events (resolve when revealed) ----

  // HINAMATSURI — Gain 3 POWER.
  JE003: [reveal([{ type: 'gainReserve', player: 'you', amount: 3 }])],

  // ---- CONFRONTATION abilities (characters use them while fighting) ----

  // HACHIMAN — Destroy one of your mortals: destroy an enemy mortal.
  JC002: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }))],
      [{ type: 'destroy', target: choose('Choose an enemy mortal to destroy', { who: 'enemy', mortal: true }) }],
    ),
  ],

  // AJI-SUKI-TAKA-HI-KONE — Tire Aji-suki-taka-hi-kone: tire two enemy characters.
  JC003: [
    confrontation(
      [tire(self)],
      [
        { type: 'tire', target: choose('Choose an enemy to tire (1 of 2)', { who: 'enemy' }, 'first') },
        { type: 'tire', target: choose('Choose an enemy to tire (2 of 2)', { who: 'enemy', not: ['first'] }) },
      ],
    ),
  ],

  // AME-NO-MI-KURAMI — Remove 1 POWER from Ame-no-mi-Kurami: move an enemy back to its pantheon.
  JC004: [confrontation([pay(1, self)], [{ type: 'moveToPantheon', target: choose('Choose an enemy to send back', { who: 'enemy' }) }])],

  // AME-NO-OSHIDO-MIMI — Give -2 STRENGTH to an enemy character.
  JC005: [confrontation([], [{ type: 'modify', attack: -2, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // SUSANOO — Remove 1 POWER from Susanoo: gain +1 STRENGTH. (Twice per turn.)
  JC014: [confrontation([pay(1, self)], [{ type: 'modify', attack: 1, target: self }], { usesPerTurn: 2 })],

  // YASUTAKI — Remove 2 POWER from Yasutaki: gain 2 POWER on your Japanese character in an oracle.
  JC011: [
    confrontation(
      [pay(2, self)],
      [{ type: 'addPower', amount: 2, target: choose('Choose your Japanese character in an oracle', { who: 'you', zones: ['oracle'], mythology: 'japanese' }) }],
    ),
  ],

  // YOROI — Gain 1 POWER on this character.
  JQ002: [confrontation([], [{ type: 'addPower', amount: 1, target: carrier }])],

  // WATER TALISMAN — Remove 1 POWER from this character: you may use its ability again.
  JQ010: [null, confrontation([pay(1, carrier)], [{ type: 'resetUses', target: carrier }])],

  // BAKE-KUJIRA — Remove 1 POWER from your summoner: tire an enemy character.
  JS002: [confrontation([pay(1, carrier)], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy' }) }])],

  // ---- More Japanese cards ----

  // YOMI — Remove 2 POWER from your central reserve: remove 2 POWER from your opponent's reserve.
  JT002: [influence([reserve(2)], [{ type: 'loseReserve', player: 'opponent', amount: 2 }])],

  // AMENOUKIHASHI — Give an enemy character -1 MAX POWER permanently.
  JT003: [influence([], [{ type: 'modify', maxPower: -1, permanent: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // O-TENGU — Gain 1 POWER for each character in your army (maximum 5).
  JC007B: [confrontation([], [gain({ count: { who: 'you', zones: ['battlefield'] }, max: 5 })])],

  // YAMA-UBA — Remove 2 POWER from your character: gain 2 POWER.
  JC008: [influence([pay(2, choose('Choose your character to pay 2 POWER', { who: 'you' }))], [gain(2)])],

  // SASUKE — If Sasuke was already on the battlefield this turn, move him to the battlefield.
  JC010: [
    confrontation(
      [],
      [{ type: 'if', test: { card: self, filter: { foughtThisTurn: true, zones: ['pantheon'] } }, then: [{ type: 'moveToBattlefield', target: self }] }],
      { fromPantheon: true },
    ),
  ],

  // INARI — (static aura); Remove 1 POWER from Inari: create a "Kitsune Spirit" (1 STRENGTH, 2 MAX POWER, 1 POWER).
  JC015: [null, influence([pay(1, self)], [{ type: 'createCharacter', token: { key: 'kitsune', name: 'KITSUNE SPIRIT', attack: 1, power: 1, maxPower: 2 } }])],

  // HOUOU — (static); Remove 1 POWER from an enemy character.
  JC016: [null, confrontation([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // OTOHIME — Discard a card: draw two cards.
  JC019: [influence([discardCost()], [{ type: 'draw', amount: 2 }])],

  // JINJA TEMPLE — Tire Jinja Temple and discard a card: draw two cards.
  JR001: [influence([tire(self), discardCost()], [{ type: 'draw', amount: 2 }])],

  // WABI-SABI — Tire: move 1 POWER from your reserve to your character, or from your character to your reserve.
  JR003: [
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
  JR005: [influence([tire(self)], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // SHOGATSU — Gain 1 POWER on each of your characters in play.
  JE001: [reveal([addPower(1, all({ who: 'you', zones: IN_PLAY }))])],

  // OBON — Your character in play gains as much POWER as it needs to reach its MAX POWER.
  JE002: [reveal([{ type: 'fillPower', target: choose('Choose your character in play', { who: 'you', zones: IN_PLAY }) }])],

  // ORIGAMI — Tire Origami: move 1 POWER from your opponent's reserve to an enemy character.
  JQ001: [influence([tire(self)], [{ type: 'movePower', from: 'opponentReserve', to: choose('Choose an enemy character', { who: 'enemy' }), amount: 1 }])],

  // BASAN — Tire your summoner: your opponent chooses whether to tire one of their gods or remove 2 POWER from it.
  JS003: [
    confrontation(
      [tire(carrier)],
      [
        {
          type: 'choice',
          by: 'opponent',
          prompt: 'Basan: tire one of your gods, or remove 2 POWER from it?',
          labels: ['Tire a god', 'Remove 2 POWER from a god'],
          branches: [
            [{ type: 'tire', target: { choose: { who: 'enemy', god: true, tired: false, zones: IN_PLAY }, prompt: 'Choose your god to tire', by: 'opponent' } }],
            [{ type: 'removePower', amount: 2, target: { choose: { who: 'enemy', god: true, zones: IN_PLAY }, prompt: 'Choose your god to lose 2 POWER', by: 'opponent' } }],
          ],
        },
      ],
    ),
  ],

  // BYAKKO — Copy the ability of an enemy character (the summoner gains it this turn).
  JS005: [confrontation([], [{ type: 'copyAbility', from: choose('Choose an enemy character to copy', { who: 'enemy', zones: IN_PLAY, hasAbility: true }), to: carrier }])],

  // NUE — Equip one of your characters with an enemy character's equipment.
  JS006: [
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
  JA006: [
    confrontation(
      [],
      [{ type: 'distribute', remove: true, amount: 4, target: choose('Remove 1 POWER from your character', { who: 'you' }) }, gain({ removed: true })],
    ),
  ],

  // NEW ORACLE — Shuffle your discarded gods-deck cards; create a new oracle with them.
  JA007: [influence([], [{ type: 'newOracle', from: all({ who: 'you', zones: ['discard'], kinds: ['character', 'resource', 'event'] }) }])],

  // SOUND OF THE ODAIKO — No one can meditate this turn.
  JA008: [influence([], [{ type: 'rule', rule: { kind: 'noMeditate' }, duration: 'turn' }])],

  // ENLIGHTENMENT — If you have four talismans of different traits equipped, gain 20 POWER.
  JA009: [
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
  JA011: [influence([], [{ type: 'swapTiming', target: choose('Choose a character', { zones: IN_PLAY }) }])],

  // BHUTAS — Split one of your oracles into two.
  // Only while no card in your oracles has POWER on it (the user, 2026-12-10, same as Pandora's Box).
  JA014: [
    influence([], [{ type: 'splitOracle', target: choose('Choose one of your oracles', { who: 'you', zones: ORACLE_TOP, kinds: ANY_KIND }) }], {
      requires: { amount: { count: { who: 'you', zones: ['oracle'], kinds: ['character', 'resource', 'equipment', 'action', 'event'], minPower: 1 } }, atMost: 0 },
    }),
  ],

  // ---- Binder batch of 2026-12-10 ----

  // AMIKIRI — INFLUENCE: Tire your summoner: choose an enemy character; it can't be assigned to the battlefield this turn.
  JS008: [influence([tire(carrier)], [{ type: 'preventAssign', target: choose('Choose an enemy character', { who: 'enemy', zones: ['pantheon'] }) }])],

  // YATA NO KAGAMI — static: gods only. INFLUENCE: Remove up to 3 POWER (in total) from your ready characters; gain as much.
  JQ011: [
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
  JQ012: [confrontation([], [gain({ count: { who: 'you', kinds: ['equipment'], slot: 'armor', zones: IN_PLAY } })])],

  // EXPULSION — CONFRONTATION: Move an enemy character to its pantheon.
  JA021: [confrontation([], [{ type: 'moveToPantheon', target: choose('Choose an enemy fighter', { who: 'enemy' }) }], { movesFighters: true })],

  // OPEN GATES — CONFRONTATION: Move your character to your pantheon; your opponent may move one of theirs to their
  //   pantheon; if they don't, you gain 4 POWER.
  JA022: [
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
  JA023: [
    confrontation(
      [],
      [{ type: 'eachPlayer', effects: [{ type: 'newOracle', from: choose('Choose your mortal to make a new oracle with', { who: 'you', zones: ['battlefield'], mortal: true }) }] }],
      { movesFighters: true },
    ),
  ],
};
