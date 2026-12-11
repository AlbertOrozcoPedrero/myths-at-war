import {
  addPower,
  all,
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

/** Aztec abilities, aligned with each card's printed abilities. */
export const AZTEC: Record<string, CardAbilities> = {
  // TLALOCAN — Remove 2 POWER from your Aztec character: gain 2 POWER.
  tlalocan: [influence([pay(2, choose('Choose your Aztec character to pay 2 POWER', { who: 'you', mythology: 'aztec' }))], [gain(2)])],

  // MICTLAN — Cancel the ability of an opponent's pantheon (until end of turn).
  mictlan: [influence([], [{ type: 'silence', target: { ref: 'enemyPantheon' }, duration: 'turn' }])],

  // HUITZILOPOCHTLI — Copy any character's ability until end of turn.
  huitzilopochtli: [influence([], [{ type: 'copyAbility', from: choose('Choose a character to copy', { zones: IN_PLAY, hasAbility: true, not: ['self'] }), to: self }])],

  // COATLICUE — Destroy your mortal: gain POWER equal to its MAX POWER.
  coatlicue: [confrontation([destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true, zones: IN_PLAY }, 'm'))], [gain({ stat: 'maxPower', of: it('m') })])],

  // CHALCHIUHTLICUE — Remove 2 POWER from her: an enemy character can't be assigned this turn.
  chalchiuhtlicue: [influence([pay(2, self)], [{ type: 'preventAssign', target: choose("Choose an enemy that can't be assigned", { who: 'enemy', zones: ['pantheon'] }) }])],

  // TLAZOLTEOTL — Remove 1 POWER from her: give -1 STRENGTH to each character on the battlefield.
  tlazolteotl: [confrontation([pay(1, self)], [{ type: 'modify', attack: -1, target: all({ zones: ['battlefield'] }) }])],

  // CHICOMECOATL — Tire: your opponent loses 1 POWER for each action they play this confrontation.
  chicomecoatl: [confrontation([tire(self)], [{ type: 'rule', rule: { kind: 'actionTax', phase: 'confrontation', who: 'opponent', pay: 'reserve' }, duration: 'turn' }])],

  // MICTLANTECUHTLI — Remove from him as much POWER as a mortal has: destroy that mortal.
  mictlantecuhtli: [
    confrontation(
      [
        { type: 'select', target: choose('Choose a mortal to destroy', { mortal: true, powerAtMost: { stat: 'power', of: self } }, 'm') },
        { type: 'removePower', amount: { stat: 'power', of: it('m') }, target: self },
      ],
      [{ type: 'destroy', target: it('m') }],
    ),
  ],

  // QUETZALCÓATL — Remove 1 POWER from him: draw a card.
  quetzalcoatl: [influence([pay(1, self)], [{ type: 'draw', amount: 1 }])],

  // TEZCATLIPOCA — Create a new oracle with your discarded character.
  tezcatlipoca: [influence([], [{ type: 'newOracle', from: choose('Choose a character in your discard', { who: 'you', zones: ['discard'] }) }])],

  // TLALOC — Tire an enemy character.
  tlaloc: [confrontation([], [{ type: 'tire', target: choose('Choose an enemy to tire', { who: 'enemy' }) }])],

  // OCELOTL — Ready Ocelotl (can be used while tired).
  ocelotl: [confrontation([], [{ type: 'ready', target: self }], { whileTired: true })],

  // OLLIN — Gain 1 POWER on your Aztec character.
  ollin: [confrontation([], [addPower(1, choose('Choose your Aztec character', { who: 'you', mythology: 'aztec' }))])],

  // XOCHIQUETZAL — Remove 1 POWER from her: destroy an equipment.
  xochiquetzal: [confrontation([pay(1, self)], [{ type: 'destroy', target: choose('Choose an equipment to destroy', { kinds: ['equipment'], zones: IN_PLAY }) }])],

  // ACAMAPICHTLI — Ready your Aztec character.
  acamapichtli: [confrontation([], [{ type: 'ready', target: choose('Choose your tired Aztec character', { who: 'you', mythology: 'aztec' }) }])],

  // XIPE-TOTEC — Your Aztec summoner copies an ability of an opponent's resource.
  xipe_totec: [
    influence(
      [],
      [
        {
          type: 'copyAbility',
          from: choose("Choose an opponent's resource", { who: 'enemy', kinds: ['resource'], zones: ['pantheon'], hasAbility: true }),
          to: choose('Choose your Aztec summoner', { who: 'you', mythology: 'aztec', traits: ['SUMMONER'] }),
        },
      ],
    ),
  ],

  // KADRU — Gain 1 POWER.
  kadru: [confrontation([], [gain(1)])],

  // XIUHTECUHTLI — Remove 1 POWER from an enemy character: gain 1 POWER on your Aztec character.
  xiuhtecuhtli: [influence([pay(1, choose('Choose an enemy to lose 1 POWER', { who: 'enemy' }))], [addPower(1, choose('Choose your Aztec character', { who: 'you', mythology: 'aztec' }))])],

  // HUEY TEOCALLI — Tire and remove 1 POWER from one of your characters: gain 3 POWER.
  huey_teocalli: [influence([tire(self), pay(1, choose('Choose your character to pay 1 POWER', { who: 'you' }))], [gain(3)])],

  // PYRAMID OF THE MOON — Tire: ready your character.
  pyramid_of_the_moon: [influence([tire(self)], [{ type: 'ready', target: choose('Choose your tired character', { who: 'you' }) }])],

  // MAIZE MAZES — Tire: remove 1 POWER from an enemy character.
  maize_mazes: [confrontation([tire(self)], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // PALACE OF MOCTEZUMA — Copy the ability of an opponent's resource.
  palace_of_moctezuma: [influence([], [{ type: 'copyAbility', from: choose("Choose an opponent's resource", { who: 'enemy', kinds: ['resource'], zones: ['pantheon'], hasAbility: true }), to: self }])],

  // SACRIFICIAL ALTAR — Tire: give -1 STRENGTH to an enemy character.
  sacrificial_altar: [influence([tire(self)], [{ type: 'modify', attack: -1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // TONALPOHUALLI — Remove 1 POWER from your characters in play: gain as much POWER as you removed.
  tonalpohualli: [reveal([removePower(1, all({ who: 'you', zones: IN_PLAY })), gain({ removed: true })])],

  // TOZOZTONTLI — Destroy a mortal in play.
  tozoztontli: [reveal([{ type: 'destroy', target: choose('Choose a mortal to destroy', { mortal: true, zones: IN_PLAY }) }])],

  // NEW FIRE RITUAL — Remove all POWER from your character: gain as much POWER as you removed.
  new_fire_ritual: [reveal([{ type: 'drain', target: choose('Choose your character to drain', { who: 'you', zones: IN_PLAY }) }, gain({ removed: true })])],

  // ATLATL — Give -1 MAX POWER permanently to an enemy character.
  atlatl: [influence([], [{ type: 'modify', maxPower: -1, permanent: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // HUITZAUHQUI — (gods only); Copy an ability of an opposing equipment.
  huitzauhqui: [
    null,
    influence([], [{ type: 'copyAbility', from: choose("Choose an enemy's equipment", { who: 'enemy', kinds: ['equipment'], zones: IN_PLAY, hasAbility: true }), to: carrier }]),
  ],

  // CUATEPOZTLI — Give -1 MAX POWER permanently to your character (minimum 0): gain 1 POWER.
  cuatepoztli: [
    influence([], [{ type: 'modify', maxPower: -1, minZero: true, permanent: true, target: choose('Choose your character', { who: 'you' }) }, gain(1)]),
  ],

  // PULQUE — Remove 1 POWER from this character and tire it: equip Pulque to an enemy character.
  pulque: [
    influence(
      [pay(1, carrier), tire(carrier)],
      [{ type: 'moveEquipment', equipment: self, to: choose('Choose an enemy to carry Pulque', { who: 'enemy' }) }],
    ),
  ],

  // GLADIATORIAL SACRIFICE — Permanently give one trait of a character in play to one of your characters.
  gladiatorial_sacrifice: [influence([], [{ type: 'copyTrait', from: choose('Choose a character to take a trait from', { zones: IN_PLAY }), target: choose('Choose your character', { who: 'you' }) }])],

  // TZOMPANTLIS — Your summoner copies an enemy character's ability.
  tzompantlis: [influence([], [{ type: 'copyAbility', from: choose('Choose an enemy character', { who: 'enemy', zones: IN_PLAY, hasAbility: true }), to: carrier }])],

  // HUITZILOPOCHTLI'S 100,000 — Your summoner copies an enemy character's MAX POWER.
  huitzilopochtlis_100_000: [influence([], [{ type: 'copyMaxPower', from: choose('Choose an enemy character', { who: 'enemy', zones: IN_PLAY }), to: carrier }])],

  // XIPE TOTEC DISGUISES — Your summoner copies an ability of an opponent's resource.
  xipe_totec_disguises: [influence([], [{ type: 'copyAbility', from: choose("Choose an opponent's resource", { who: 'enemy', kinds: ['resource'], zones: ['pantheon'], hasAbility: true }), to: carrier }])],

  // PATHS OF TEHULI — Discard all your cards: draw as many cards as you discarded, minus one.
  paths_of_tehuli: [influence([], [{ type: 'rehand', less: 1 }])],

  // ACTIVE SACRIFICE — Destroy your mortal: gain as much POWER as its MAX POWER.
  active_sacrifice: [confrontation([destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true, zones: IN_PLAY }, 'm'))], [gain({ stat: 'maxPower', of: it('m') })])],

  // THE THEFT OF FIRE — Remove all STRENGTH bonuses from the characters on the battlefield.
  the_theft_of_fire: [confrontation([], [{ type: 'clearAttackChanges', which: 'bonuses', target: all({ zones: ['battlefield'] }) }])],

  // OBSIDIAN HAWK — Destroy your mortal: destroy an enemy mortal.
  obsidian_hawk: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true, zones: IN_PLAY }))],
      [{ type: 'destroy', target: choose('Choose an enemy mortal to destroy', { who: 'enemy', mortal: true, zones: IN_PLAY }) }],
    ),
  ],

  // WAR CHANTS — Destroy your mortal: remove 2 POWER from your opponent's reserve.
  war_chants: [confrontation([destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true, zones: IN_PLAY }))], [{ type: 'loseReserve', player: 'opponent', amount: 2 }])],

  // TRIBUTES OF CONQUEST — Move X of your characters to your pantheon: gain X POWER.
  tributes_of_conquest: [
    confrontation(
      [{ type: 'moveToPantheon', target: { choose: { who: 'you', zones: ['battlefield'] }, prompt: 'Choose your characters to move back', as: 'x', min: 1, max: 9 } }],
      [gain({ countVar: 'x' })],
      { movesFighters: true },
    ),
  ],

  // DART — Give -2 MAX POWER permanently to an enemy character.
  dart: [influence([], [{ type: 'modify', maxPower: -2, permanent: true, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // FIVE MAIDENS — Remove 1 POWER from an enemy character.
  five_maidens: [confrontation([], [removePower(1, choose('Choose an enemy character', { who: 'enemy' }))])],

  // HUICHOLES — Drain and destroy your mortal: your character gains STRENGTH equal to the POWER removed.
  huicholes: [
    confrontation(
      [drainCost(choose('Choose your mortal to drain and destroy', { who: 'you', mortal: true, zones: IN_PLAY }, 'm')), destroyCost(it('m'))],
      [{ type: 'modify', attack: { removed: true }, target: payer }],
    ),
  ],

  // MIST OF THE SMOKING MIRROR — Flip (reveal) one or two cards in your oracles.
  mist_of_the_smoking_mirror: [influence([], [{ type: 'revealOracle', target: { choose: { who: 'you', zones: ['oracleHidden'] }, prompt: 'Choose one or two of your oracles', min: 1, max: 2 } }])],

  // OCTLI TOAST — Gain 2 POWER on a character in play.
  octli_toast: [influence([], [addPower(2, choose('Choose a character in play', { zones: IN_PLAY }))])],

  // THE BLACK ANT — The battle winner takes control of a resource with cost ≤ the margin.
  the_black_ant: [influence([], [{ type: 'battleMode', mode: 'stealResource' }])],

  // THE EAGLE AND THE CACTUS — Return a summon from your discard pile to your hand.
  the_eagle_and_the_cactus: [influence([], [{ type: 'returnToHand', target: choose('Choose a summon in your discard', { who: 'you', zones: ['designDiscard'], kinds: ['equipment'], summon: true }) }])],

  // WARRIOR'S RITUAL — Destroy a character with 0 MAX POWER.
  warriors_ritual: [influence([], [{ type: 'destroy', target: choose('Choose a character with 0 MAX POWER', { maxMaxPower: 0, zones: IN_PLAY }) }])],

  // THE WARRIOR'S OFFERING (binder batch of 2026-12-10) — CONFRONTATION: Tire an enemy character.
  the_warriors_offering: [confrontation([], [{ type: 'tire', target: choose('Choose an enemy character to tire', { who: 'enemy' }) }])],

  // TONATIUH (binder photo p6 of 2026-12-10) — INFLUENCE: Give +1 STRENGTH to your Aztec WARRIORS.
  tonatiuh: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', zones: IN_PLAY, traits: ['WARRIOR'], mythology: 'aztec' }) }])],
};
