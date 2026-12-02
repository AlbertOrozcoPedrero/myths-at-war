import { all, carrier, choose, confrontation, destroyCost, influence, it, pay, payer, reveal, self, tire, type CardAbilities } from './helpers';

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

  // EARTH TALISMAN — static cost reduction (later); INFLUENCE: Give -1 ATTACK to an enemy character.
  JQ007: [null, influence([], [{ type: 'modify', attack: -1, target: choose('Choose an enemy character to get -1 ATTACK', { who: 'enemy' }) }])],

  // FIRE TALISMAN — static cost reduction (later); INFLUENCE: Choose an enemy character; remove 1 POWER from it.
  JQ008: [null, influence([], [{ type: 'removePower', amount: 1, target: choose('Choose an enemy character to lose 1 POWER', { who: 'enemy' }) }])],

  // KIRIN — INFLUENCE: Choose your mortal in an oracle and remove 1 POWER from your summoner: move the mortal to your pantheon.
  JS001: [
    influence(
      [{ type: 'select', target: choose('Choose your mortal in an oracle', { who: 'you', zones: ['oracle'], mortal: true }, 'mortal') }, pay(1, carrier)],
      [{ type: 'moveToPantheon', target: it('mortal') }],
    ),
  ],

  // AOSAGINOBI — INFLUENCE: Remove 1 POWER from your summoner: create a character with 2 ATTACK and 2 POWER. Destroy it at the end of the turn.
  JS004: [
    influence(
      [pay(1, carrier)],
      [{ type: 'createCharacter', token: { key: 'aosaginobi-flame', name: 'AOSAGINOBI FLAME', attack: 2, power: 2, maxPower: 2 }, destroyAtEndOfTurn: true }],
    ),
  ],

  // ---- Action cards (played from the hand) ----

  // MIRACULOUS HEALING — CONFRONTATION: Gain 1 POWER on your character.
  JA001: [confrontation([], [{ type: 'addPower', amount: 1, target: payer }])],

  // MITSUDOMOE — CONFRONTATION: Gain 2 POWER on your character and remove 2 POWER from an enemy character.
  JA002: [
    confrontation([], [
      { type: 'addPower', amount: 2, target: payer },
      { type: 'removePower', amount: 2, target: choose('Choose an enemy character', { who: 'enemy' }) },
    ]),
  ],

  // WEAKENING MIST — ENVIRONMENT, CONFRONTATION: Give -2 ATTACK to each character on the battlefield.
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

  // BUTTERFLY AND WARRIOR — BATTLE, INFLUENCE: the player with more ATTACK gains POWER equal to the margin (no reserve loss).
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

  // AME-NO-OSHIDO-MIMI — Give -2 ATTACK to an enemy character.
  JC005: [confrontation([], [{ type: 'modify', attack: -2, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // SUSANOO — Remove 1 POWER from Susanoo: gain +1 ATTACK. (Twice per turn.)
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
};
