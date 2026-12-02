import { all, carrier, choose, influence, it, self, tire, pay, type CardAbilities } from './helpers';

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
};
