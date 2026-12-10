import type { StaticAbility } from '../../engine/effects/types';
import {
  carrier,
  addPower,
  all,
  ANY_KIND,
  choose,
  confrontation,
  destroyCost,
  gain,
  IN_PLAY,
  influence,
  it,
  ORACLE_TOP,
  pay,
  removePower,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

const yourMortal = (prompt: string) => destroyCost(choose(prompt, { who: 'you', mortal: true }));

/**
 * ERA II abilities of the classic mythologies (Norse, Japanese, Greek, Aztec, Egyptian,
 * Cthulhu, gray), aligned with each card's printed abilities. null = static (see the
 * statics below) or not playable yet.
 */
export const ERA2_CLASSIC: Record<string, CardAbilities> = {
  // ---- Norse ----

  // NIDAVELLIR — INFLUENCE: Reduce by 1 POWER the cost of weapons and armour when you equip them to your characters this turn.
  NT003: [influence([], [{ type: 'rule', rule: { kind: 'equipDiscount', amount: 1, traits: ['WEAPON', 'ARMOR'] }, duration: 'turn' }])],

  // GRIDR — CONFRONTATION: Cancel a character's ability.
  NC018: [confrontation([], [{ type: 'silence', duration: 'turn', oneAbility: true, target: choose("Choose a character to cancel", { hasAbility: true }) }])],

  // ALVISS — INFLUENCE: Give +1 STRENGTH permanently to an Armour.
  NC019: [
    influence([], [{ type: 'modify', attack: 1, permanent: true, target: choose('Choose an armour', { kinds: ['equipment'], slot: 'armor', zones: IN_PLAY }) }]),
  ],

  // BERGELMIR — INFLUENCE: Tire a weapon.
  NC020: [influence([], [{ type: 'tire', target: choose('Choose a weapon to tire', { kinds: ['equipment'], slot: 'weapon', zones: IN_PLAY, tired: false }) }])],

  // HREIDMAR — CONFRONTATION: Move to its pantheon a character with less STRENGTH than Hreidmar.
  NC021: [confrontation([], [{ type: 'moveToPantheon', target: choose('Choose a character with less STRENGTH than Hreidmar', { attackVs: { ref: 'self', cmp: 'lt' } }) }])],

  // BRENNA — INFLUENCE: Give the trait WARRIOR to your character; if it is Norse, permanently.
  NC022: [
    influence(
      [{ type: 'select', target: choose('Choose your character to become a WARRIOR', { who: 'you' }, 'c') }],
      [
        {
          type: 'if',
          test: { card: it('c'), filter: { mythology: 'norse' } },
          then: [{ type: 'modify', addTraits: ['WARRIOR'], permanent: true, target: it('c') }],
          else: [{ type: 'modify', addTraits: ['WARRIOR'], target: it('c') }],
        },
      ],
    ),
  ],

  // SIGTUNA — INFLUENCE: Create an armour (+1 STRENGTH / 0 cost / -1 MAX POWER) and equip it to one of your characters.
  // No "Tire" printed: once per turn, no tire cost.
  NR006: [
    influence(
      [],
      [
        {
          type: 'createEquipment',
          token: { key: 'sigtuna-armor', name: 'FORGED ARMOUR', kind: 'equipment', slot: 'armor', attack: 1, maxPower: -1 },
          target: choose('Choose your character to get the armour', { who: 'you', freeSlot: 'armor' }),
        },
      ],
    ),
  ],

  // AMULET OF BROKKR — INFLUENCE: This character can use its ability even while tired.
  NQ008: [influence([], [{ type: 'rule', rule: { kind: 'usesTired' }, target: carrier, duration: 'turn' }])],

  // WINGED HELM — static: This character has the trait VALKYRIE.
  NQ009: [null],

  // ZOHL — INFLUENCE: Give +1 MAX POWER permanently to an armour.
  NS006: [
    influence([], [{ type: 'modify', maxPower: 1, permanent: true, target: choose('Choose an armour', { kinds: ['equipment'], slot: 'armor', zones: IN_PLAY }) }]),
  ],

  // BROKKR'S FORGE — CONFRONTATION: Swap the MAX POWER and STRENGTH of an armour.
  NA012: [confrontation([], [{ type: 'swapStats', stats: ['attack', 'maxPower'], target: choose('Choose an armour', { kinds: ['equipment'], slot: 'armor' }) }])],

  // JORMUNGANDR — INFLUENCE: Destroy your mortal: destroy a resource.
  NA013: [
    influence([yourMortal('Choose your mortal to destroy')], [{ type: 'destroy', target: choose('Choose a resource to destroy', { kinds: ['resource'], zones: ['pantheon'] }) }]),
  ],

  // ---- Japanese ----

  // IZANAGI — INFLUENCE: Give -3 MAX POWER permanently to a God.
  JC020: [influence([], [{ type: 'modify', maxPower: -3, permanent: true, target: choose('Choose a god', { god: true }) }])],

  // IZANAMI — INFLUENCE: Choose an enemy character: its controller chooses whether to remove 2 POWER from their reserve or drain the character.
  JC021: [
    influence(
      [{ type: 'select', target: choose('Choose an enemy character', { who: 'enemy' }, 'c') }],
      [
        {
          type: 'choice',
          by: 'opponent',
          prompt: 'Izanami: remove 2 POWER from your reserve, or drain your character?',
          labels: ['Remove 2 POWER from my reserve', 'Drain the character'],
          branches: [[{ type: 'loseReserve', player: 'opponent', amount: 2 }], [{ type: 'drain', target: it('c') }]],
        },
      ],
    ),
  ],

  // KASAI — CONFRONTATION: Move your SAMURAI from your discard pile to the battlefield.
  JC022: [confrontation([], [{ type: 'moveToBattlefield', target: choose('Choose your SAMURAI in your discard pile', { who: 'you', zones: ['discard'], traits: ['SAMURAI'] }) }])],

  // KAWATARO — INFLUENCE: After Kawataro is assigned, the assignment cost of the next character assigned this turn increases by 4 POWER.
  JC023: [influence([], [{ type: 'rule', rule: { kind: 'nextAssignCost', amount: 4, count: 1, after: 'self' }, duration: 'turn' }])],

  // ROKUROKUBI — CONFRONTATION: Remove 1 POWER from the opponent's reserve.
  JC024: [confrontation([], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // TAKEYAMA — INFLUENCE: Create an ASHIGARU character (1 STRENGTH / 0 cost / 2 MAX POWER).
  // No "Tire" printed: once per turn, no tire cost.
  JR006: [influence([], [{ type: 'createCharacter', token: { key: 'ashigaru', name: 'ASHIGARU', attack: 1, power: 0, maxPower: 2, traits: ['ASHIGARU'] } }])],

  // HEBI — INFLUENCE: Tire a character with 0 MAX POWER.
  JS007: [influence([], [{ type: 'tire', target: choose('Choose a character with 0 MAX POWER', { maxMaxPower: 0, tired: false }) }])],

  // IZANAMI'S CURSE — PORTAL. static: A player who uses their pantheon's ability removes 1 POWER from their reserve.
  //   INFLUENCE: Put this card into play permanently in your pantheon.
  JA018: [null, influence([], [{ type: 'putIntoPlay' }])],

  // JOROGUMO — CONFRONTATION: Tire your summoner: give -2 MAX POWER permanently to a character.
  JA019: [
    confrontation(
      [tire(choose('Choose your summoner to tire', { who: 'you', traits: ['SUMMONER'], tired: false }))],
      [{ type: 'modify', maxPower: -2, permanent: true, target: choose('Choose a character', {}) }],
    ),
  ],

  // PROTECTION OF OROCHI — INFLUENCE: Increase by 1 the assignment cost of all characters whose mythology differs from their controller's pantheon.
  JA020: [influence([], [{ type: 'rule', rule: { kind: 'assignCost', amount: 1, foreign: true }, duration: 'turn' }])],

  // ---- Greek ----

  // PALLANTEUM — CONFRONTATION: Ready your character with the trait HERO.
  GT003: [confrontation([], [{ type: 'ready', target: choose('Choose your tired HERO', { who: 'you', traits: ['HERO'], tired: true }) }])],

  // ACHILLES — CONFRONTATION: Double the STRENGTH of the weapon equipped on Achilles.
  GC019: [
    confrontation(
      [],
      [
        {
          type: 'modify',
          target: all({ kinds: ['equipment'], slot: 'weapon', on: self, zones: IN_PLAY }),
          attack: { stat: 'attack', of: all({ kinds: ['equipment'], slot: 'weapon', on: self, zones: IN_PLAY }) },
        },
      ],
    ),
  ],

  // ARTEMIS — static: Can carry two weapons. CONFRONTATION: Ready your HERO.
  GC020: [null, confrontation([], [{ type: 'ready', target: choose('Choose your tired HERO', { who: 'you', traits: ['HERO'], tired: true }) }])],

  // APHRODITE — INFLUENCE: Give +1 MAX POWER permanently to your character.
  GC021: [influence([], [{ type: 'modify', maxPower: 1, permanent: true, target: choose('Choose your character', { who: 'you' }) }])],

  // LEONIDAS — CONFRONTATION: Tire Leonidas: give +1 STRENGTH to your HEROES.
  GC022: [confrontation([tire(self)], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['HERO'] }) }])],

  // JASON — INFLUENCE: Give +1 STRENGTH to a weapon.
  GC023: [influence([], [{ type: 'modify', attack: 1, target: choose('Choose a weapon', { kinds: ['equipment'], slot: 'weapon', zones: IN_PLAY }) }])],

  // GALATEA — CONFRONTATION: Tire Galatea: ready up to two Greek characters.
  GC024: [
    confrontation(
      [tire(self)],
      [{ type: 'ready', target: { choose: { mythology: 'greek', tired: true }, prompt: 'Choose up to two Greek characters to ready', min: 0, max: 2 } }],
    ),
  ],

  // STYGIAN LAGOON — CONFRONTATION: Tire Stygian Lagoon: gain 2 POWER on your HERO in your oracle.
  GR006: [confrontation([tire(self)], [addPower(2, choose('Choose your HERO in your oracle', { who: 'you', zones: ['oracle'], traits: ['HERO'] }))])],

  // BOW OF SES — CONFRONTATION: Return a removed ability to your pantheon.
  GQ010: [confrontation([], [{ type: 'restore', target: { ref: 'yourPantheon' } }])],

  // SHIELD OF PERSEUS — static: Other players' actions cannot remove POWER from this character.
  GQ011: [null],

  // OLYMPIAN BETRAYAL — ENVIRONMENT, CONFRONTATION: Gain 1 POWER on all your created characters.
  GA019: [confrontation([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', created: true }) }])],

  // ---- Aztec ----

  // EL DORADO — CONFRONTATION: Gain 1 POWER for each Aztec character in your army.
  AT003: [confrontation([], [gain({ count: { who: 'you', zones: ['battlefield'], mythology: 'aztec' } })])],

  // ISSE — INFLUENCE: Remove the text of a card in an oracle or a pantheon.
  // Read as: a face-up oracle card or a card in a pantheon, any player's; removed for good.
  AC019: [
    influence(
      [],
      [{ type: 'silence', duration: 'turn', target: choose('Choose a card in an oracle or a pantheon', { zones: ['oracle', 'pantheon'], kinds: ANY_KIND, hasAbility: true }) }],
    ),
  ],

  // COYOLXAUHQUI — INFLUENCE: Ready your Aztec character.
  AC020: [influence([], [{ type: 'ready', target: choose('Choose your tired Aztec character', { who: 'you', mythology: 'aztec', tired: true }) }])],

  // XBALANQUE — INFLUENCE: Give the trait WARRIOR to your character.
  AC021: [influence([], [{ type: 'modify', addTraits: ['WARRIOR'], target: choose('Choose your character to become a WARRIOR', { who: 'you' }) }])],

  // MOCTEZUMA — INFLUENCE: Reduce by 1 POWER the assignment cost of your next Aztec character assigned this turn.
  AC022: [influence([], [{ type: 'rule', rule: { kind: 'nextAssignCost', amount: -1, count: 1, own: true, filter: { mythology: 'aztec' } }, duration: 'turn' }])],

  // HUNAHPU — static: Cannot be assigned to the battlefield.
  AC023: [null],

  // JUDGMENT OF AMMIT — CONFRONTATION: Destroy one of your equipments: destroy an enemy equipment.
  AS006: [
    confrontation(
      [destroyCost(choose('Choose your equipment to destroy', { who: 'you', kinds: ['equipment'] }))],
      [{ type: 'destroy', target: choose('Choose an enemy equipment to destroy', { who: 'enemy', kinds: ['equipment'] }) }],
    ),
  ],

  // THE HUNTER — INFLUENCE: Swap a character's STRENGTH and its cost.
  AA014: [influence([], [{ type: 'swapStats', stats: ['attack', 'cost'], target: choose("Choose a character to swap its STRENGTH and cost", {}) }])],

  // TLAHTOCOLLI SACRIFICE — CONFRONTATION: Destroy your mortal: gain half its cost in POWER in your oracle.
  // Read as: on one of your characters in an oracle (like Stygian Lagoon); half rounds down.
  AA015: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }, 'm'))],
      [{ type: 'addPower', amount: { stat: 'cost', of: it('m'), half: true }, target: choose('Choose your character or resource in your oracle', { who: 'you', zones: ['oracle'], kinds: ['character', 'resource'] }) }],
    ),
  ],

  // ---- Egyptian ----

  // GEB — CONFRONTATION: Gain 1 POWER on your Egyptian characters.
  ET003: [confrontation([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', mythology: 'egyptian' }) }])],

  // APOPHIS — INFLUENCE: Your opponents' next event is discarded without effect.
  EC020: [influence([], [{ type: 'rule', rule: { kind: 'nextEventCancelled', opponent: true }, duration: 'permanent' }])],

  // AMENHOTEP III — CONFRONTATION: Ready a resource with cost 2 or less; you may use it again this turn.
  EC021: [
    confrontation(
      [],
      [{ type: 'ready', resetUses: true, target: choose('Choose your resource with cost 2 or less', { who: 'you', kinds: ['resource'], zones: ['pantheon'], maxCost: 2, tired: true }) }],
    ),
  ],

  // SEKHMET — CONFRONTATION: Ready your Egyptian character.
  EC022: [confrontation([], [{ type: 'ready', target: choose('Choose your tired Egyptian character', { who: 'you', mythology: 'egyptian', tired: true }) }])],

  // AHMOSE — static: Costs 1 POWER less for Nut (read from the text).
  //   INFLUENCE: Take a card from the bottom of your oracle and put it on top of that oracle.
  EC023: [null, influence([], [{ type: 'bottomToTop', target: choose('Choose one of your oracles', { who: 'you', zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // PILLAR OF EDFU — CONFRONTATION: Tire another of your resources: give +2 STRENGTH to your character.
  ER007: [
    confrontation(
      [tire(choose('Choose another of your resources to tire', { who: 'you', kinds: ['resource'], zones: ['pantheon'], tired: false, not: ['self'] }))],
      [{ type: 'modify', attack: 2, target: choose('Choose your character', { who: 'you' }) }],
    ),
  ],

  // BOILS AND SORES — INFLUENCE: Destroy Boils and Sores: permanently reduce all transfers by 1.
  ES008: [influence([destroyCost(self)], [{ type: 'transfers', player: 'each', amount: -1, permanent: true }])],

  // INSPECTION OF KHUFU — INFLUENCE: Tire your BUILDER: ready your resource with cost 2 or less, and you may use it again.
  EA021: [
    influence(
      [tire(choose('Choose your BUILDER to tire', { who: 'you', traits: ['BUILDER'], tired: false }))],
      [{ type: 'ready', resetUses: true, target: choose('Choose your resource with cost 2 or less', { who: 'you', kinds: ['resource'], zones: ['pantheon'], maxCost: 2, tired: true }) }],
    ),
  ],

  // ---- Cthulhu ----

  // NYARLATHOTEP — INFLUENCE: Destroy your mortal: remove up to 3 POWER from an enemy character.
  CC019: [influence([yourMortal('Choose your mortal to destroy')], [removePower(3, choose('Choose an enemy character', { who: 'enemy' }))])],

  // GHATANOTHOA — INFLUENCE: Destroy your mortal and name a card: cancel all effects of cards with that name.
  CC020: [influence([yourMortal('Choose your mortal to destroy')], [{ type: 'silenceName' }])],

  // GHOUL — CONFRONTATION: Move a character from a discard pile under an oracle of its controller.
  CC021: [
    confrontation(
      [],
      [
        {
          type: 'putUnderOracle',
          card: choose('Choose a character in a discard pile', { zones: ['discard'] }, 'c'),
          oracle: choose("Choose an oracle of that card's owner", { zones: ORACLE_TOP, kinds: ANY_KIND, ownerOf: 'c' }),
        },
      ],
    ),
  ],

  // SHOGGOTH — INFLUENCE: Give -1 MAX POWER permanently to this character (minimum 0): give +1 STRENGTH permanently to this character.
  // The "cost" can only be paid while Shoggoth has MAX POWER to lose.
  CC022: [
    influence(
      [],
      [
        {
          type: 'if',
          test: { amount: { stat: 'maxPower', of: self }, atLeast: 1 },
          then: [
            { type: 'modify', maxPower: -1, permanent: true, minZero: true, target: self },
            { type: 'modify', attack: 1, permanent: true, target: self },
          ],
        },
      ],
    ),
  ],

  // CHARLES DEXTER WARD — INFLUENCE: Give the trait MADMAN to a character.
  CC023: [influence([], [{ type: 'modify', addTraits: ['MADMAN'], target: choose('Choose a character to become a MADMAN', {}) }])],

  // CURIOSITY SHOP — INFLUENCE: Move a GREAT OLD ONE with more than half its MAX POWER from your oracle to your pantheon.
  // No "Tire" printed: once per turn, no tire cost.
  CR006: [
    influence([], [{ type: 'moveToPantheon', target: choose('Choose your GREAT OLD ONE in an oracle', { who: 'you', zones: ['oracle'], traits: ['GREAT OLD ONE'], moreThanHalfMax: true }) }]),
  ],

  // ---- Gray (no mythology) ----

  // TRANSYLVANIA — INFLUENCE: Ready your character with the trait MONSTER.
  XT003: [influence([], [{ type: 'ready', target: choose('Choose your tired MONSTER', { who: 'you', traits: ['MONSTER'], tired: true }) }])],

  // ARTEDIL — CONFRONTATION: Change this confrontation's resolution to the one in the rulebook.
  XC008: [confrontation([], [{ type: 'battleMode', mode: 'normal' }])],

  // FRANKY — static: Enters play tired.
  XC009: [null],

  // MUMMY — static: Cannot be destroyed.
  XC010: [null],

  // VLADIMIR — CONFRONTATION: Remove 1 POWER from an enemy character: gain 1 POWER on Vladimir.
  XC011: [confrontation([pay(1, choose('Choose an enemy character to lose 1 POWER', { who: 'enemy', minPower: 1 }))], [addPower(1, self)])],

  // GAROU — static: Garou has +1 STRENGTH if the starting player does not control it.
  XC012: [null],

  // M — INFLUENCE: Ready your character with the trait DEMON.
  XC013: [influence([], [{ type: 'ready', target: choose('Choose your tired DEMON', { who: 'you', traits: ['DEMON'], tired: true }) }])],

  // PAK — INFLUENCE: Gain 1 POWER on your GREAT OLD ONE in an oracle.
  XC014: [influence([], [addPower(1, choose('Choose your GREAT OLD ONE in an oracle', { who: 'you', zones: ['oracle'], traits: ['GREAT OLD ONE'] }))])],

  // TRISHA — INFLUENCE: Destroy a NEWS card.
  XC015: [influence([], [{ type: 'destroy', target: choose('Choose a NEWS card to destroy', { zones: ['news'], kinds: ['action'], traits: ['NEWS'] }) }])],

  // PYRAMIDS IN ANTARCTICA — INFLUENCE: Gain 2 POWER on your character without mythology.
  // No "Tire" printed: once per turn, no tire cost.
  XR005: [influence([], [addPower(2, choose('Choose your character without mythology', { who: 'you', mythology: 'gray' }))])],

  // COLLATERAL DAMAGE — Give -2 MAX POWER to all characters until end of turn.
  XE002: [reveal([{ type: 'modify', maxPower: -2, target: all({ zones: IN_PLAY }) }])],

  // TACTICAL ADVANTAGE — All players gain 5 POWER; the God of Gods victory condition is permanently increased by 5 POWER.
  XE003: [reveal([{ type: 'gainReserve', player: 'each', amount: 5 }, { type: 'raiseWinPower', amount: 5 }])],

  // TREASON IN THE RANKS — All players discard a card.
  XE004: [reveal([{ type: 'discardChosen', player: 'each', amount: 1 }])],

  // WORDS OF HAPPINESS — FESTIVAL. Gain 4 POWER split among any number of your characters in the pantheon.
  XE005: [reveal([{ type: 'distribute', amount: 4, target: choose('Give 1 POWER to your character in the pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // CERBERUS'S WATCH — NEWS. static: Increases by 1 POWER the cost of resources and characters in this oracle.
  //   INFLUENCE: Put this card into play permanently on an oracle.
  XA001: [null, influence([], [{ type: 'putOnOracle', oracle: choose('Choose an oracle', { who: 'any', zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // CREATION — CONFRONTATION: Create a character (0 STRENGTH / 0 cost / 1 MAX POWER) with the trait MONSTER in the pantheon.
  XA002: [confrontation([], [{ type: 'createCharacter', token: { key: 'creation-monster', name: 'MONSTER', attack: 0, power: 0, maxPower: 1, traits: ['MONSTER'] } }])],

  // ECSTASY — INFLUENCE: Gain 2 POWER on your character; destroy it at the end of the turn.
  XA003: [
    influence([], [
      { type: 'addPower', amount: 2, target: choose('Choose your character', { who: 'you' }, 'x') },
      { type: 'destroyAtEndOfTurn', target: it('x') },
    ]),
  ],

  // KELPIE SIGHTING — NEWS. static: Events revealed in this oracle are discarded without effect.
  //   INFLUENCE: Put this card into play permanently on an oracle.
  XA004: [null, influence([], [{ type: 'putOnOracle', oracle: choose('Choose an oracle', { who: 'any', zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // KING OF DEATH — CONFRONTATION: Permanently remove all STRENGTH bonuses from a character.
  XA005: [confrontation([], [{ type: 'clearAttackChanges', which: 'bonuses', target: choose('Choose a character', {}) }])],

  // MANEKI NEKO — INFLUENCE: Search your design deck for a PORTAL and put it into your hand. Shuffle the rest of the design deck.
  XA006: [influence([], [{ type: 'searchDesignToHand', filter: { kinds: ['action'], traits: ['PORTAL'] } }])],
};

/** Always-on abilities of these cards. */
export const ERA2_CLASSIC_STATICS: Record<string, StaticAbility[]> = {
  // WINGED HELM — This character has the trait VALKYRIE.
  NQ009: [{ type: 'grantTraits', traits: ['VALKYRIE'] }],
  // IZANAMI'S CURSE — A player who uses their pantheon's ability removes 1 POWER from their reserve.
  JA018: [{ type: 'pantheonAbilityTax', amount: 1 }],
  // ARTEMIS — Can carry two weapons.
  GC020: [{ type: 'weaponSlots', amount: 2 }],
  // SHIELD OF PERSEUS — Other players' actions cannot remove POWER from this character.
  GQ011: [{ type: 'protectCarrier' }],
  // HUNAHPU — Cannot be assigned to the battlefield.
  AC023: [{ type: 'cannotAssign' }],
  // FRANKY — Enters play tired.
  XC009: [{ type: 'entersTired' }],
  // MUMMY — Cannot be destroyed.
  XC010: [{ type: 'indestructible' }],
  // GAROU — +1 STRENGTH if the starting player does not control it.
  XC012: [{ type: 'attackUnlessActive', amount: 1 }],
  // CERBERUS'S WATCH — Resources and characters in this oracle cost 1 POWER more.
  XA001: [{ type: 'oracleCost', amount: 1 }],
  // KELPIE SIGHTING — Events revealed in this oracle are discarded without effect.
  XA004: [{ type: 'oracleCancelsEvents' }],
};
