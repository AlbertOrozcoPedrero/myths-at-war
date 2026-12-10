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
  ORACLE_TOP,
  pay,
  removePower,
  reserve,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

const RESOURCES_IN_PANTHEON = { who: 'you' as const, kinds: ['resource' as const], zones: ['pantheon' as const] };

/** Egyptian abilities, aligned with each card's printed abilities. */
export const EGYPTIAN: Record<string, CardAbilities> = {
  // NUT — Put an event discarded by another player under one of your oracles.
  ET001: [
    influence(
      [],
      [
        {
          type: 'putUnderOracle',
          card: choose("Choose an event in your opponent's discard", { who: 'enemy', zones: ['discard'], kinds: ['event'] }),
          oracle: choose('Choose one of your oracles', { who: 'you', zones: ORACLE_TOP, kinds: ANY_KIND }),
        },
      ],
    ),
  ],

  // DUAT — Remove 2 POWER: discard all cards in one oracle of a player with as many oracles as you or more.
  ET002: [
    influence(
      [reserve(2)],
      [{ type: 'discardOracle', target: choose('Choose an oracle to discard', { zones: ORACLE_TOP, kinds: ANY_KIND, holderHasAsManyOracles: true }) }],
    ),
  ],

  // RA — Tire and drain your mortal: give Ra as much POWER and STRENGTH as the POWER removed.
  EC001: [
    influence(
      [tire(choose('Choose your mortal to tire and drain', { who: 'you', mortal: true, tired: false }, 'm')), drainCost(it('m'))],
      [
        { type: 'addPower', amount: { removed: true }, target: self },
        { type: 'modify', attack: { removed: true }, target: self },
      ],
    ),
  ],

  // ISIS — Remove 1 POWER from your reserve: remove 1 POWER from the opponent's reserve.
  EC002: [influence([reserve(1)], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // OSIRIS — Remove 1 POWER from Osiris: move a mortal from your oracle to your pantheon.
  EC003: [influence([pay(1, self)], [{ type: 'moveToPantheon', target: choose('Choose your mortal in an oracle', { who: 'you', zones: ['oracle'], mortal: true }) }])],

  // ANUBIS — Tire a summon.
  EC004: [influence([], [{ type: 'tire', target: choose('Choose a summon to tire', { kinds: ['equipment'], summon: true, tired: false, zones: IN_PLAY }) }])],

  // HATHOR — Drain Hathor: gain as much POWER as you removed, split among the characters in your army.
  EC005: [confrontation([drainCost(self)], [{ type: 'distribute', amount: { removed: true }, target: choose('Give 1 POWER to your fighter', { who: 'you', zones: ['battlefield'] }) }])],

  // BASTET — Remove up to 2 POWER from an oracle.
  EC006: [influence([], [removePower(2, choose('Choose a card in an oracle', { zones: ['oracle'], kinds: ANY_KIND }))])],

  // THOTH — Remove 1 POWER from Thoth: gain 2 POWER on a resource in your oracle.
  EC007: [influence([pay(1, self)], [addPower(2, choose('Choose a resource in your oracle', { who: 'you', zones: ['oracle'], kinds: ['resource'] }))])],

  // HORUS — Remove 2 POWER from a character.
  EC008: [confrontation([], [removePower(2, choose('Choose a character', {}))])],

  // SETH — Tire an enemy resource.
  EC009: [influence([], [{ type: 'tire', target: choose('Choose an enemy resource', { who: 'enemy', kinds: ['resource'], zones: ['pantheon'], tired: false }) }])],

  // RAMESSES II — Remove 1 POWER from every character with less MAX POWER than Ramesses II.
  EC010: [confrontation([], [removePower(1, all({ zones: IN_PLAY, maxPowerVs: { ref: 'self', cmp: 'lt' } }))])],

  // SCORPION KING — +1 STRENGTH for each resource in your pantheon, maximum 3.
  EC011: [confrontation([], [{ type: 'modify', attack: { count: RESOURCES_IN_PANTHEON, max: 3 }, target: self }])],

  // IMHOTEP — Gain 1 POWER on Imhotep for each resource in your pantheon, maximum 3.
  EC012: [influence([], [{ type: 'addPower', amount: { count: RESOURCES_IN_PANTHEON, max: 3 }, target: self }])],

  // FLESH-EATER — Drain it: create that many "Creature" characters (1 STRENGTH, 0 MAX POWER, 1 POWER), destroyed after the battle.
  EC014: [
    confrontation(
      [drainCost(self)],
      [
        {
          type: 'createCharacter',
          token: { key: 'creature', name: 'CREATURE', attack: 1, power: 1, maxPower: 0, traits: ['CREATURE'] },
          count: { removed: true },
          destroyAfterBattle: true,
        },
      ],
    ),
  ],

  // CLEOPATRA — Gain 1 POWER on your character.
  EC015: [influence([], [addPower(1, choose('Choose your character', { who: 'you' }))])],

  // TUTANKHAMUN — Look at the top card of an oracle; if it's an event, discard it.
  EC016: [influence([], [{ type: 'peekOracle', discardEvent: 'must', target: choose('Choose an oracle to look at', { zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // WEPWAWET — Remove 1 POWER: move a character to the battlefield; its owner picks the army.
  EC018: [confrontation([pay(1, self)], [{ type: 'moveToBattlefieldOwnerPicksArmy', target: choose('Choose a character in a pantheon', { zones: ['pantheon'] }) }])],

  // BENNU — Move Bennu from your discard pile to your pantheon (used from the discard pile).
  EC019: [influence([], [{ type: 'moveToPantheon', target: self }], { fromDiscard: true })],

  // KOM OMBO — Tire: gain 1 POWER on your mortal character.
  ER001: [influence([tire(self)], [addPower(1, choose('Choose your mortal', { who: 'you', mortal: true }))])],

  // GIZA — Tire: gain 1 POWER for each resource you control, maximum 3.
  ER002: [influence([tire(self)], [gain({ count: RESOURCES_IN_PANTHEON, max: 3 })])],

  // ABU SIMBEL — Tire: gain 1 POWER on your GOD.
  ER003: [influence([tire(self)], [addPower(1, choose('Choose your god', { who: 'you', traits: ['GOD'] }))])],

  // KARNAK — Tire: look at the top card of an oracle; you may put it at the bottom.
  ER004: [influence([tire(self)], [{ type: 'peekOracle', mayBottom: true, target: choose('Choose an oracle to look at', { zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // THEBES — Move one of your equipments between two of your characters, ignoring its cost.
  ER005: [
    influence(
      [],
      [
        {
          type: 'moveEquipment',
          equipment: choose('Choose your equipment to move', { who: 'you', kinds: ['equipment'], zones: IN_PLAY }, 'eq'),
          to: choose('Choose the character to carry it', { who: 'you', zones: IN_PLAY }),
        },
      ],
    ),
  ],

  // ARCHITECT'S PLANS — Move your resource in an oracle to your pantheon, paying its cost from your reserve.
  ER006: [influence([], [{ type: 'moveToPantheon', payCost: 'reserve', target: choose('Choose your resource in an oracle', { who: 'you', zones: ['oracle'], kinds: ['resource'] }) }])],

  // AKHET — Search this oracle for a resource; it goes on top, the rest is shuffled.
  EE001: [reveal([{ type: 'searchOracle', filter: { kinds: ['resource'] } }])],

  // PERET — After revealing your oracles, gain 2 POWER on a resource in your oracle.
  EE002: [reveal([addPower(2, choose('Choose your resource in an oracle', { who: 'you', zones: ['oracle'], kinds: ['resource'] }))], { afterReveal: true })],

  // SHEMU — All players lose 1 POWER.
  EE003: [reveal([{ type: 'loseReserve', player: 'each', amount: 1 }])],

  // CLEOPATRA'S BATH — Tire a god and give it +2 POWER.
  EE004: [reveal([{ type: 'tire', target: choose('Choose a god', { god: true, tired: false, zones: IN_PLAY }, 'g') }, addPower(2, it('g'))])],

  // SCORPION KING'S MACE — Remove the STRENGTH penalties from this character.
  EQ001: [confrontation([], [{ type: 'clearAttackChanges', which: 'penalties', target: carrier }])],

  // DUAMUTEF — Draw a card.
  EQ003: [confrontation([], [{ type: 'draw', amount: 1 }])],

  // QEBEHSENUEF — Gain 2 POWER on this character.
  EQ005: [confrontation([], [addPower(2, carrier)])],

  // EYE OF RA — (gods only); Remove 2 POWER from your mortal: give +2 STRENGTH to this character.
  EQ006: [null, influence([pay(2, choose('Choose your mortal to pay 2 POWER', { who: 'you', mortal: true }))], [{ type: 'modify', attack: 2, target: carrier }])],

  // BOOK OF THE DEAD — Move your character from your discard pile to your pantheon, paying its cost from your reserve.
  EQ007: [influence([], [{ type: 'moveToPantheon', payCost: 'reserve', target: choose('Choose your character in the discard', { who: 'you', zones: ['discard'] }) }])],

  // PLAGUE OF FROGS — Cancel a character's ability (until end of turn).
  ES001: [influence([], [{ type: 'silence', duration: 'turn', oneAbility: true, target: choose('Choose a character to cancel', { zones: IN_PLAY, hasAbility: true }) }])],

  // BLOOD IN THE NILE — Tire this summoner: tire an opposing resource.
  ES002: [influence([tire(carrier)], [{ type: 'tire', target: choose('Choose an enemy resource', { who: 'enemy', kinds: ['resource'], zones: ['pantheon'], tired: false }) }])],

  // PLAGUE OF LOCUSTS — Destroy it: all players lose as much POWER as their number of oracles.
  ES003: [confrontation([destroyCost(self)], [{ type: 'loseReserve', player: 'each', amount: { oracles: true } }])],

  // DEATH OF THE FIRSTBORN — Destroy it and a character you control: your opponent destroys a character with equal MAX POWER.
  ES004: [
    influence(
      [destroyCost(self), destroyCost(choose('Choose your character to destroy', { who: 'you', zones: IN_PLAY }, 'v'))],
      [
        {
          type: 'destroy',
          target: { choose: { who: 'enemy', zones: IN_PLAY, maxPowerVs: { var: 'v', cmp: 'eq' } }, prompt: 'Destroy one of your characters with that MAX POWER', by: 'opponent' },
        },
      ],
    ),
  ],

  // THREE DAYS OF DARKNESS — Give -2 STRENGTH to an enemy character.
  ES005: [confrontation([], [{ type: 'modify', attack: -2, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // CATTLE PESTILENCE — Destroy your mortal: remove 1 POWER from the opponent's reserve.
  ES006: [influence([destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }))], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // HAIL AND FIRE — Destroy it: destroy an equipment with cost 1 or more.
  ES007: [influence([destroyCost(self)], [{ type: 'destroy', target: choose('Choose an equipment with cost 1 or more', { kinds: ['equipment'], minCost: 1, zones: IN_PLAY }) }])],

  // MUMMIFICATION — Tire your god: drain an enemy mortal.
  EA001: [influence([tire(choose('Choose your god to tire', { who: 'you', god: true }))], [{ type: 'drain', target: choose('Choose an enemy mortal', { who: 'enemy', mortal: true }) }])],

  // HIEROGLYPHS — Tire your character: give +1 POWER to two other characters.
  EA002: [
    influence(
      [tire(choose('Choose your character to tire', { who: 'you' }, 'h'))],
      [{ type: 'addPower', amount: 1, target: { choose: { zones: IN_PLAY, not: ['h'] }, prompt: 'Choose two other characters', min: 2, max: 2 } }],
    ),
  ],

  // BEGINNINGS OF MEDICINE — Gain 2 POWER on your mortal.
  EA003: [influence([], [addPower(2, choose('Choose your mortal', { who: 'you', mortal: true }))])],

  // GAZE OF KHAFRE — Tire and drain your mortal: remove as much POWER as drained from the opponent's reserve, maximum 2.
  EA004: [
    influence(
      [tire(choose('Choose your mortal to tire and drain', { who: 'you', mortal: true, tired: false }, 'm')), drainCost(it('m'))],
      [{ type: 'loseReserve', player: 'opponent', amount: { removed: true, max: 2 } }],
    ),
  ],

  // EYE OF THE SUN — No player can gain POWER in their reserve during this influence phase.
  EA005: [influence([], [{ type: 'rule', rule: { kind: 'noReserveGain', phase: 'influence' }, duration: 'turn' }])],

  // THE SEVEN SCORPIONS — Redistribute all the POWER among your characters.
  EA006: [confrontation([], [{ type: 'redistribute', filter: { who: 'you', zones: ['battlefield'] } }])],

  // DATES FOR THE GODS — Tire your god: remove 1 POWER from the opponent's reserve.
  EA007: [confrontation([tire(choose('Choose your god to tire', { who: 'you', god: true, zones: IN_PLAY }))], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // ANKH — Ready your character.
  EA008: [influence([], [{ type: 'ready', target: choose('Choose your tired character', { who: 'you', tired: true }) }])],

  // THE MUMMY'S CURSE — Until your next influence phase, festivals are discarded without effect.
  EA009: [influence([], [{ type: 'rule', rule: { kind: 'festivalsCancelled' }, duration: 'untilYourNextInfluence' }])],

  // CROCODILE PENS — Tire an equipment.
  EA010: [influence([], [{ type: 'tire', target: choose('Choose an equipment to tire', { kinds: ['equipment'], tired: false, zones: IN_PLAY }) }])],

  // DEATH BLOW — Remove 2 POWER from a mortal.
  EA011: [influence([], [removePower(2, choose('Choose a mortal', { mortal: true }))])],

  // DEIFICATION — Give the trait GOD and +1 STRENGTH to your mortal.
  EA012: [confrontation([], [{ type: 'modify', attack: 1, addTraits: ['GOD'], target: choose('Choose your mortal', { who: 'you', mortal: true }) }])],

  // DESERT MIRAGES — Remove 1 POWER from your oracle: gain 2 POWER on your character.
  EA013: [
    influence(
      [pay(1, choose('Choose your oracle card to pay 1 POWER', { who: 'you', zones: ['oracle'], kinds: ANY_KIND }))],
      [addPower(2, choose('Choose your character', { who: 'you' }))],
    ),
  ],

  // FLOODING OF THE NILE — No player can remove POWER from your reserve during this influence phase.
  EA014: [influence([], [{ type: 'rule', rule: { kind: 'reserveProtected', phase: 'influence' }, duration: 'turn' }])],

  // LADY OF DARKNESS — Look at the top card of two oracles; you may discard an event.
  EA015: [
    influence(
      [],
      [
        { type: 'peekOracle', discardEvent: 'may', target: choose('Choose an oracle to look at', { zones: ORACLE_TOP, kinds: ANY_KIND }, 'o1') },
        { type: 'peekOracle', discardEvent: 'may', target: choose('Choose another oracle to look at', { zones: ORACLE_TOP, kinds: ANY_KIND, not: ['o1'] }) },
      ],
    ),
  ],

  // NITOCRIS' SANDAL — Create a new oracle with a card discarded by another player.
  EA016: [influence([], [{ type: 'newOracle', from: choose("Choose a card in your opponent's discard", { who: 'enemy', zones: ['discard'], kinds: ANY_KIND }) }])],

  // PYRAMID MAZES — Tire two of your mortals: drain an enemy character.
  EA017: [
    confrontation(
      [tire({ choose: { who: 'you', mortal: true, zones: IN_PLAY }, prompt: 'Choose two of your mortals to tire', min: 2, max: 2 })],
      [{ type: 'drain', target: choose('Choose an enemy to drain', { who: 'enemy' }) }],
    ),
  ],

  // THE FOUR GENERALS — Move a resource with cost ≤ your characters in pantheon from your discard to your pantheon.
  EA018: [
    influence(
      [],
      [
        {
          type: 'moveToPantheon',
          target: choose('Choose a resource in your discard', { who: 'you', zones: ['discard'], kinds: ['resource'], maxCost: { count: { who: 'you', zones: ['pantheon'] } } }),
        },
      ],
    ),
  ],

  // THE JUDGMENT OF OSIRIS — The battle winner takes an enemy with MAX POWER ≤ half the margin, permanently.
  EA019: [influence([], [{ type: 'battleMode', mode: 'controlEnemy' }])],

  // THE RISE OF AMUN — Your characters assigned this turn get +1 STRENGTH and are destroyed after the battle.
  EA020: [influence([], [{ type: 'rule', rule: { kind: 'assignedBonus', attack: 1, destroyAfterBattle: true }, duration: 'turn' }])],

  // (was GQ006)
  // CHARIOTEER — Move this character to the battlefield if it has been there this turn.
  EQ008: [
    confrontation(
      [],
      [{ type: 'if', test: { card: carrier, filter: { foughtThisTurn: true, zones: ['pantheon'] } }, then: [{ type: 'moveToBattlefield', target: carrier }] }],
      { fromPantheon: true },
    ),
  ],


  // APOP (binder photo p6 of 2026-12-10) — INFLUENCE: Tire Apop: cancel a character's ability (until end of turn).
  EC024: [
    influence(
      [tire(self)],
      [{ type: 'silence', duration: 'turn', oneAbility: true, target: choose("Choose a character to cancel", { zones: IN_PLAY, hasAbility: true }) }],
    ),
  ],
};
