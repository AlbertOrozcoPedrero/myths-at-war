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
  nidavellir: [influence([], [{ type: 'rule', rule: { kind: 'equipDiscount', amount: 1, traits: ['WEAPON', 'ARMOR'] }, duration: 'turn' }])],

  // GRIDR — CONFRONTATION: Cancel a character's ability.
  gridr: [confrontation([], [{ type: 'silence', duration: 'turn', oneAbility: true, target: choose("Choose a character to cancel", { hasAbility: true }) }])],

  // ALVISS — INFLUENCE: Give +1 STRENGTH permanently to an Armour.
  alviss: [
    influence([], [{ type: 'modify', attack: 1, permanent: true, target: choose('Choose an armour', { kinds: ['equipment'], slot: 'armor', zones: IN_PLAY }) }]),
  ],

  // BERGELMIR — INFLUENCE: Tire a weapon.
  bergelmir: [influence([], [{ type: 'tire', target: choose('Choose a weapon to tire', { kinds: ['equipment'], slot: 'weapon', zones: IN_PLAY }) }])],

  // HREIDMAR — CONFRONTATION: Move to its pantheon a character with less STRENGTH than Hreidmar.
  hreidmar: [confrontation([], [{ type: 'moveToPantheon', target: choose('Choose a character with less STRENGTH than Hreidmar', { attackVs: { ref: 'self', cmp: 'lt' } }) }])],

  // BRENNA — INFLUENCE: Give the trait WARRIOR to your character; if it is Norse, permanently.
  brenna: [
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
  sigtuna: [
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
  amulet_of_brokkr: [influence([], [{ type: 'rule', rule: { kind: 'usesTired' }, target: carrier, duration: 'turn' }])],

  // WINGED HELM — static: This character has the trait VALKYRIE.
  winged_helm: [null],

  // ZOHL — INFLUENCE: Give +1 MAX POWER permanently to an armour.
  zohl: [
    influence([], [{ type: 'modify', maxPower: 1, permanent: true, target: choose('Choose an armour', { kinds: ['equipment'], slot: 'armor', zones: IN_PLAY }) }]),
  ],

  // BROKKR'S FORGE — CONFRONTATION: Swap the MAX POWER and STRENGTH of an armour.
  brokkrs_forge: [confrontation([], [{ type: 'swapStats', stats: ['attack', 'maxPower'], target: choose('Choose an armour', { kinds: ['equipment'], slot: 'armor' }) }])],

  // JORMUNGANDR — INFLUENCE: Destroy your mortal: destroy a resource.
  jormungandr: [
    influence([yourMortal('Choose your mortal to destroy')], [{ type: 'destroy', target: choose('Choose a resource to destroy', { kinds: ['resource'], zones: ['pantheon'] }) }]),
  ],

  // ---- Japanese ----

  // IZANAGI — INFLUENCE: Give -3 MAX POWER permanently to a God.
  izanagi: [influence([], [{ type: 'modify', maxPower: -3, permanent: true, target: choose('Choose a god', { god: true }) }])],

  // IZANAMI — INFLUENCE: Choose an enemy character: its controller chooses whether to remove 2 POWER from their reserve or drain the character.
  izanami: [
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
  kasai: [confrontation([], [{ type: 'moveToBattlefield', target: choose('Choose your SAMURAI in your discard pile', { who: 'you', zones: ['discard'], traits: ['SAMURAI'] }) }])],

  // KAWATARO — INFLUENCE: After Kawataro is assigned, the assignment cost of the next character assigned this turn increases by 4 POWER.
  kawataro: [influence([], [{ type: 'rule', rule: { kind: 'nextAssignCost', amount: 4, count: 1, after: 'self' }, duration: 'turn' }])],

  // ROKUROKUBI — CONFRONTATION: Remove 1 POWER from the opponent's reserve.
  rokurokubi: [confrontation([], [{ type: 'loseReserve', player: 'opponent', amount: 1 }])],

  // TAKEYAMA — INFLUENCE: Create an ASHIGARU character (1 STRENGTH / 0 cost / 2 MAX POWER).
  // No "Tire" printed: once per turn, no tire cost.
  takeyama: [influence([], [{ type: 'createCharacter', token: { key: 'ashigaru', name: 'ASHIGARU', attack: 1, power: 0, maxPower: 2, traits: ['ASHIGARU'] } }])],

  // HEBI — INFLUENCE: Tire a character with 0 MAX POWER.
  hebi: [influence([], [{ type: 'tire', target: choose('Choose a character with 0 MAX POWER', { maxMaxPower: 0 }) }])],

  // IZANAMI'S CURSE — PORTAL. static: A player who uses their pantheon's ability removes 1 POWER from their reserve.
  //   INFLUENCE: Put this card into play permanently in your pantheon.
  izanamis_curse: [null, influence([], [{ type: 'putIntoPlay' }])],

  // JOROGUMO — CONFRONTATION: Tire your summoner: give -2 MAX POWER permanently to a character.
  jorogumo: [
    confrontation(
      [tire(choose('Choose your summoner to tire', { who: 'you', traits: ['SUMMONER'] }))],
      [{ type: 'modify', maxPower: -2, permanent: true, target: choose('Choose a character', {}) }],
    ),
  ],

  // PROTECTION OF OROCHI — INFLUENCE: Increase by 1 the assignment cost of all characters whose mythology differs from their controller's pantheon.
  protection_of_orochi: [influence([], [{ type: 'rule', rule: { kind: 'assignCost', amount: 1, foreign: true }, duration: 'turn' }])],

  // ---- Greek ----

  // PALLANTEUM — CONFRONTATION: Ready your character with the trait HERO.
  pallanteum: [confrontation([], [{ type: 'ready', target: choose('Choose your tired HERO', { who: 'you', traits: ['HERO'] }) }])],

  // ACHILLES — CONFRONTATION: Double the STRENGTH of the weapon equipped on Achilles.
  achilles: [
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
  artemis: [null, confrontation([], [{ type: 'ready', target: choose('Choose your tired HERO', { who: 'you', traits: ['HERO'] }) }])],

  // APHRODITE — INFLUENCE: Give +1 MAX POWER permanently to your character.
  aphrodite: [influence([], [{ type: 'modify', maxPower: 1, permanent: true, target: choose('Choose your character', { who: 'you' }) }])],

  // LEONIDAS — CONFRONTATION: Tire Leonidas: give +1 STRENGTH to your HEROES.
  leonidas: [confrontation([tire(self)], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['HERO'] }) }])],

  // JASON — INFLUENCE: Give +1 STRENGTH to a weapon.
  jason: [influence([], [{ type: 'modify', attack: 1, target: choose('Choose a weapon', { kinds: ['equipment'], slot: 'weapon', zones: IN_PLAY }) }])],

  // GALATEA — CONFRONTATION: Tire Galatea: ready up to two Greek characters.
  galatea: [
    confrontation(
      [tire(self)],
      [{ type: 'ready', target: { choose: { mythology: 'greek' }, prompt: 'Choose up to two Greek characters to ready', min: 0, max: 2 } }],
    ),
  ],

  // STYGIAN LAGOON — CONFRONTATION: Tire Stygian Lagoon: gain 2 POWER on your HERO in your oracle.
  stygian_lagoon: [confrontation([tire(self)], [addPower(2, choose('Choose your HERO in your oracle', { who: 'you', zones: ['oracle'], traits: ['HERO'] }))])],

  // BOW OF SES — CONFRONTATION: Return a removed ability to your pantheon.
  bow_of_ses: [confrontation([], [{ type: 'restore', target: { ref: 'yourPantheon' } }])],

  // SHIELD OF PERSEUS — static: Other players' actions cannot remove POWER from this character.
  shield_of_perseus: [null],

  // OLYMPIAN BETRAYAL — ENVIRONMENT, CONFRONTATION: Gain 1 POWER on all your created characters.
  olympian_betrayal: [confrontation([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', created: true }) }])],

  // ---- Aztec ----

  // EL DORADO — CONFRONTATION: Gain 1 POWER for each Aztec character in your army.
  el_dorado: [confrontation([], [gain({ count: { who: 'you', zones: ['battlefield'], mythology: 'aztec' } })])],

  // ISSE — INFLUENCE: Remove the text of a card in an oracle or a pantheon.
  // Read as: a face-up oracle card or a card in a pantheon, any player's; removed for good.
  isse: [
    influence(
      [],
      [{ type: 'silence', duration: 'turn', target: choose('Choose a card in an oracle or a pantheon', { zones: ['oracle', 'pantheon'], kinds: ANY_KIND, hasAbility: true }) }],
    ),
  ],

  // COYOLXAUHQUI — INFLUENCE: Ready your Aztec character.
  coyolxauhqui: [influence([], [{ type: 'ready', target: choose('Choose your tired Aztec character', { who: 'you', mythology: 'aztec' }) }])],

  // XBALANQUE — INFLUENCE: Give the trait WARRIOR to your character.
  xbalanque: [influence([], [{ type: 'modify', addTraits: ['WARRIOR'], target: choose('Choose your character to become a WARRIOR', { who: 'you' }) }])],

  // MOCTEZUMA — INFLUENCE: Reduce by 1 POWER the assignment cost of your next Aztec character assigned this turn.
  moctezuma: [influence([], [{ type: 'rule', rule: { kind: 'nextAssignCost', amount: -1, count: 1, own: true, filter: { mythology: 'aztec' } }, duration: 'turn' }])],

  // HUNAHPU — static: Cannot be assigned to the battlefield.
  hunahpu: [null],

  // JUDGMENT OF AMMIT — CONFRONTATION: Destroy one of your equipments: destroy an enemy equipment.
  judgment_of_ammit: [
    confrontation(
      [destroyCost(choose('Choose your equipment to destroy', { who: 'you', kinds: ['equipment'] }))],
      [{ type: 'destroy', target: choose('Choose an enemy equipment to destroy', { who: 'enemy', kinds: ['equipment'] }) }],
    ),
  ],

  // THE HUNTER — INFLUENCE: Swap a character's STRENGTH and its cost.
  the_hunter: [influence([], [{ type: 'swapStats', stats: ['attack', 'cost'], target: choose("Choose a character to swap its STRENGTH and cost", {}) }])],

  // TLAHTOCOLLI SACRIFICE — CONFRONTATION: Destroy your mortal: gain half its cost in POWER in your oracle.
  // Read as: on one of your characters in an oracle (like Stygian Lagoon); half rounds down.
  tlahtocolli_sacrifice: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }, 'm'))],
      [{ type: 'addPower', amount: { stat: 'cost', of: it('m'), half: true }, target: choose('Choose your character or resource in your oracle', { who: 'you', zones: ['oracle'], kinds: ['character', 'resource'] }) }],
    ),
  ],

  // ---- Egyptian ----

  // GEB — CONFRONTATION: Gain 1 POWER on your Egyptian characters.
  geb: [confrontation([], [{ type: 'addPower', amount: 1, target: all({ who: 'you', mythology: 'egyptian' }) }])],

  // APOPHIS — INFLUENCE: Your opponents' next event is discarded without effect.
  apophis: [influence([], [{ type: 'rule', rule: { kind: 'nextEventCancelled', opponent: true }, duration: 'permanent' }])],

  // AMENHOTEP III — CONFRONTATION: Ready a resource with cost 2 or less; you may use it again this turn.
  amenhotep_iii: [
    confrontation(
      [],
      [{ type: 'ready', resetUses: true, target: choose('Choose your resource with cost 2 or less', { who: 'you', kinds: ['resource'], zones: ['pantheon'], maxCost: 2 }) }],
    ),
  ],

  // SEKHMET — CONFRONTATION: Ready your Egyptian character.
  sekhmet: [confrontation([], [{ type: 'ready', target: choose('Choose your tired Egyptian character', { who: 'you', mythology: 'egyptian' }) }])],

  // AHMOSE — static: Costs 1 POWER less for Nut (read from the text).
  //   INFLUENCE: Take a card from the bottom of your oracle and put it on top of that oracle.
  ahmose: [null, influence([], [{ type: 'bottomToTop', target: choose('Choose one of your oracles', { who: 'you', zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // PILLAR OF EDFU — CONFRONTATION: Tire another of your resources: give +2 STRENGTH to your character.
  pillar_of_edfu: [
    confrontation(
      [tire(choose('Choose another of your resources to tire', { who: 'you', kinds: ['resource'], zones: ['pantheon'], not: ['self'] }))],
      [{ type: 'modify', attack: 2, target: choose('Choose your character', { who: 'you' }) }],
    ),
  ],

  // BOILS AND SORES — INFLUENCE: Destroy Boils and Sores: permanently reduce all transfers by 1.
  boils_and_sores: [influence([destroyCost(self)], [{ type: 'transfers', player: 'each', amount: -1, permanent: true }])],

  // INSPECTION OF KHUFU — INFLUENCE: Tire your BUILDER: ready your resource with cost 2 or less, and you may use it again.
  inspection_of_khufu: [
    influence(
      [tire(choose('Choose your BUILDER to tire', { who: 'you', traits: ['BUILDER'] }))],
      [{ type: 'ready', resetUses: true, target: choose('Choose your resource with cost 2 or less', { who: 'you', kinds: ['resource'], zones: ['pantheon'], maxCost: 2 }) }],
    ),
  ],

  // ---- Cthulhu ----

  // NYARLATHOTEP — INFLUENCE: Destroy your mortal: remove up to 3 POWER from an enemy character.
  nyarlathotep: [influence([yourMortal('Choose your mortal to destroy')], [removePower(3, choose('Choose an enemy character', { who: 'enemy' }))])],

  // GHATANOTHOA — INFLUENCE: Destroy your mortal and name a card: cancel all effects of cards with that name.
  ghatanothoa: [influence([yourMortal('Choose your mortal to destroy')], [{ type: 'silenceName' }])],

  // GHOUL — CONFRONTATION: Move a character from a discard pile under an oracle of its controller.
  ghoul: [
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
  shoggoth: [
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
  charles_dexter_ward: [influence([], [{ type: 'modify', addTraits: ['MADMAN'], target: choose('Choose a character to become a MADMAN', {}) }])],

  // CURIOSITY SHOP — INFLUENCE: Move a GREAT OLD ONE with more than half its MAX POWER from your oracle to your pantheon.
  // No "Tire" printed: once per turn, no tire cost.
  curiosity_shop: [
    influence([], [{ type: 'moveToPantheon', target: choose('Choose your GREAT OLD ONE in an oracle', { who: 'you', zones: ['oracle'], traits: ['GREAT OLD ONE'], moreThanHalfMax: true }) }]),
  ],

  // ---- Gray (no mythology) ----

  // TRANSYLVANIA — INFLUENCE: Ready your character with the trait MONSTER.
  transylvania: [influence([], [{ type: 'ready', target: choose('Choose your tired MONSTER', { who: 'you', traits: ['MONSTER'] }) }])],

  // ARTEDIL — CONFRONTATION: Change this confrontation's resolution to the one in the rulebook.
  artedil: [confrontation([], [{ type: 'battleMode', mode: 'normal' }])],

  // FRANKY — static: Enters play tired.
  franky: [null],

  // MUMMY — static: Cannot be destroyed.
  mummy: [null],

  // VLADIMIR — CONFRONTATION: Remove 1 POWER from an enemy character: gain 1 POWER on Vladimir.
  vladimir: [confrontation([pay(1, choose('Choose an enemy character to lose 1 POWER', { who: 'enemy', minPower: 1 }))], [addPower(1, self)])],

  // GAROU — static: Garou has +1 STRENGTH if the starting player does not control it.
  garou: [null],

  // M — INFLUENCE: Ready your character with the trait DEMON.
  m: [influence([], [{ type: 'ready', target: choose('Choose your tired DEMON', { who: 'you', traits: ['DEMON'] }) }])],

  // PAK — INFLUENCE: Gain 1 POWER on your GREAT OLD ONE in an oracle.
  pak: [influence([], [addPower(1, choose('Choose your GREAT OLD ONE in an oracle', { who: 'you', zones: ['oracle'], traits: ['GREAT OLD ONE'] }))])],

  // TRISHA — INFLUENCE: Destroy a NEWS card.
  trisha: [influence([], [{ type: 'destroy', target: choose('Choose a NEWS card to destroy', { zones: ['news'], kinds: ['action'], traits: ['NEWS'] }) }])],

  // PYRAMIDS IN ANTARCTICA — INFLUENCE: Gain 2 POWER on your character without mythology.
  // No "Tire" printed: once per turn, no tire cost.
  pyramids_in_antarctica: [influence([], [addPower(2, choose('Choose your character without mythology', { who: 'you', mythology: 'gray' }))])],

  // COLLATERAL DAMAGE — Give -2 MAX POWER to all characters until end of turn.
  collateral_damage: [reveal([{ type: 'modify', maxPower: -2, target: all({ zones: IN_PLAY }) }])],

  // TACTICAL ADVANTAGE — All players gain 5 POWER; the God of Gods victory condition is permanently increased by 5 POWER.
  tactical_advantage: [reveal([{ type: 'gainReserve', player: 'each', amount: 5 }, { type: 'raiseWinPower', amount: 5 }])],

  // TREASON IN THE RANKS — All players discard a card.
  treason_in_the_ranks: [reveal([{ type: 'discardChosen', player: 'each', amount: 1 }])],

  // WORDS OF HAPPINESS — FESTIVAL. Gain 4 POWER split among any number of your characters in the pantheon.
  words_of_happiness: [reveal([{ type: 'distribute', amount: 4, target: choose('Give 1 POWER to your character in the pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // CERBERUS'S WATCH — NEWS. static: Increases by 1 POWER the cost of resources and characters in this oracle.
  //   INFLUENCE: Put this card into play permanently on an oracle.
  cerberuss_watch: [null, influence([], [{ type: 'putOnOracle', oracle: choose('Choose an oracle', { who: 'any', zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // CREATION — CONFRONTATION: Create a character (0 STRENGTH / 0 cost / 1 MAX POWER) with the trait MONSTER in the pantheon.
  creation: [confrontation([], [{ type: 'createCharacter', token: { key: 'creation-monster', name: 'MONSTER', attack: 0, power: 0, maxPower: 1, traits: ['MONSTER'] } }])],

  // ECSTASY — INFLUENCE: Gain 2 POWER on your character; destroy it at the end of the turn.
  ecstasy: [
    influence([], [
      { type: 'addPower', amount: 2, target: choose('Choose your character', { who: 'you' }, 'x') },
      { type: 'destroyAtEndOfTurn', target: it('x') },
    ]),
  ],

  // KELPIE SIGHTING — NEWS. static: Events revealed in this oracle are discarded without effect.
  //   INFLUENCE: Put this card into play permanently on an oracle.
  kelpie_sighting: [null, influence([], [{ type: 'putOnOracle', oracle: choose('Choose an oracle', { who: 'any', zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // KING OF DEATH — CONFRONTATION: Permanently remove all STRENGTH bonuses from a character.
  king_of_death: [confrontation([], [{ type: 'clearAttackChanges', which: 'bonuses', target: choose('Choose a character', {}) }])],

  // MANEKI NEKO — INFLUENCE: Search your design deck for a PORTAL and put it into your hand. Shuffle the rest of the design deck.
  maneki_neko: [influence([], [{ type: 'searchDesignToHand', filter: { kinds: ['action'], traits: ['PORTAL'] } }])],
};

/** Always-on abilities of these cards. */
export const ERA2_CLASSIC_STATICS: Record<string, StaticAbility[]> = {
  // WINGED HELM — This character has the trait VALKYRIE.
  winged_helm: [{ type: 'grantTraits', traits: ['VALKYRIE'] }],
  // IZANAMI'S CURSE — A player who uses their pantheon's ability removes 1 POWER from their reserve.
  izanamis_curse: [{ type: 'pantheonAbilityTax', amount: 1 }],
  // ARTEMIS — Can carry two weapons.
  artemis: [{ type: 'weaponSlots', amount: 2 }],
  // SHIELD OF PERSEUS — Other players' actions cannot remove POWER from this character.
  shield_of_perseus: [{ type: 'protectCarrier' }],
  // HUNAHPU — Cannot be assigned to the battlefield.
  hunahpu: [{ type: 'cannotAssign' }],
  // FRANKY — Enters play tired.
  franky: [{ type: 'entersTired' }],
  // MUMMY — Cannot be destroyed.
  mummy: [{ type: 'indestructible' }],
  // GAROU — +1 STRENGTH if the starting player does not control it.
  garou: [{ type: 'attackUnlessActive', amount: 1 }],
  // CERBERUS'S WATCH — Resources and characters in this oracle cost 1 POWER more.
  cerberuss_watch: [{ type: 'oracleCost', amount: 1 }],
  // KELPIE SIGHTING — Events revealed in this oracle are discarded without effect.
  kelpie_sighting: [{ type: 'oracleCancelsEvents' }],
};
