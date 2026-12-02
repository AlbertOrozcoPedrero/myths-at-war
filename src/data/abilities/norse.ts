import { carrier, choose, influence, self, tire, pay, type CardAbilities } from './helpers';

/**
 * Norse abilities, aligned with each card's printed abilities.
 * null = not playable yet (CONFRONTATION, static, or waiting on a rules answer).
 */
export const NORSE: Record<string, CardAbilities> = {
  // ASGARD — INFLUENCE: Gain 2 POWER on your Norse character in an oracle.
  NT001: [influence([], [{ type: 'addPower', amount: 2, target: choose('Choose your Norse character in an oracle', { who: 'you', zones: ['oracle'], mythology: 'norse' }) }])],

  // ODIN — INFLUENCE: Ready your Norse character.
  NC001: [influence([], [{ type: 'ready', target: choose('Choose your tired Norse character', { who: 'you', mythology: 'norse', tired: true }) }])],

  // THOR — INFLUENCE: Tire Thor: search your design deck for "Mjolnir" and equip it. (CONFRONTATION later.)
  NC002: [influence([tire(self)], [{ type: 'searchEquip', name: 'MJOLNIR', target: self }]), null],

  // EIR — INFLUENCE: Gain 1 POWER on your character.
  NC005: [influence([], [{ type: 'addPower', amount: 1, target: choose('Choose your character', { who: 'you' }) }])],

  // FRIGG — INFLUENCE: Look at the top card of your design deck; you may put it at the bottom.
  NC008: [influence([], [{ type: 'peekDesignTop' }])],

  // NORN — INFLUENCE: Tire Norn: draw a card.
  NR002: [influence([tire(self)], [{ type: 'draw', amount: 1 }])],

  // SMITHY — INFLUENCE: Tire Smithy: create a +1 ATTACK weapon and equip it to one of your characters.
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
};
