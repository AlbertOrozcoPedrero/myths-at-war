import {
  addPower,
  all,
  ANY_KIND,
  carrier,
  choose,
  confrontation,
  destroyCost,
  gain,
  IN_PLAY,
  influence,
  ORACLE_TOP,
  pay,
  payer,
  removePower,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

/** All cultist tokens are the same "Cultist" token. */
const CULTIST = { key: 'cultist', name: 'CULTIST', attack: 0, power: 0, maxPower: 1, traits: ['CULTIST'] };
const yourMortal = (prompt: string) => destroyCost(choose(prompt, { who: 'you', mortal: true }));

/** Cthulhu abilities, aligned with each card's printed abilities. */
export const CTHULHU: Record<string, CardAbilities> = {
  // R'LYEH — Create a "Mad Cultist" (0 STRENGTH / 0 POWER / 1 MAX POWER).
  rlyeh: [influence([], [{ type: 'createCharacter', token: CULTIST }])],

  // K'N-YAN — Tire an opposing resource.
  kn_yan: [influence([], [{ type: 'tire', target: choose('Choose an enemy resource', { who: 'enemy', kinds: ['resource'], zones: ['pantheon'] }) }])],

  // CTHULHU — Destroy your mortal: permanently remove the text of a pantheon.
  cthulhu: [influence([yourMortal('Choose your mortal to destroy')], [{ type: 'silence', duration: 'permanent', target: { ref: 'enemyPantheon' } }])],

  // SHUB-NIGGURATH — Destroy your mortal: permanently remove an ability of a resource.
  shub_niggurath: [
    influence([yourMortal('Choose your mortal to destroy')], [{ type: 'silence', duration: 'permanent', target: choose('Choose a resource', { kinds: ['resource'], zones: ['pantheon'], hasAbility: true }) }]),
  ],

  // AZATHOTH — Destroy your mortal: destroy an equipment that is not a summon.
  azathoth: [influence([yourMortal('Choose your mortal to destroy')], [{ type: 'destroy', target: choose('Choose an equipment', { kinds: ['equipment'], summon: false, zones: IN_PLAY }) }])],

  // YIG — Destroy your mortal: permanently remove an ability of a summon.
  yig: [
    influence(
      [yourMortal('Choose your mortal to destroy')],
      [{ type: 'silence', duration: 'permanent', target: choose('Choose a summon', { kinds: ['equipment'], summon: true, zones: IN_PLAY, hasAbility: true }) }],
    ),
  ],

  // YOG-SOTHOTH — Destroy your mortal: permanently remove an ability of a character.
  yog_sothoth: [influence([yourMortal('Choose your mortal to destroy')], [{ type: 'silence', duration: 'permanent', target: choose('Choose a character', { zones: IN_PLAY, hasAbility: true }) }])],

  // DUNWICH HORROR — Destroy a drained mortal; Dunwich Horror gains +1 STRENGTH.
  dunwich_horror: [
    confrontation(
      [],
      [
        { type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true }) },
        { type: 'modify', attack: 1, target: self },
      ],
    ),
  ],

  // WILBUR — Ready a CREATURE.
  wilbur: [influence([], [{ type: 'ready', target: choose('Choose a tired CREATURE', { traits: ['CREATURE'] }) }])],

  // NIGHTGAUNT — Give +1 STRENGTH to all your MADMEN.
  nightgaunt: [confrontation([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['MADMAN'] }) }])],

  // BYAKHEE — Give -1 STRENGTH to a GOD.
  byakhee: [influence([], [{ type: 'modify', attack: -1, target: choose('Choose a god', { traits: ['GOD'] }) }])],

  // HASTUR — Tire a DEMON or GREAT OLD ONE.
  hastur: [influence([], [{ type: 'tire', target: choose('Choose a DEMON or GREAT OLD ONE', { traits: ['DEMON', 'GREAT OLD ONE'] }) }])],

  // ITHAQUA — Remove 1 POWER from Ithaqua: move your character to the battlefield.
  ithaqua: [confrontation([pay(1, self)], [{ type: 'moveToBattlefield', target: choose('Choose your character in the pantheon', { who: 'you', zones: ['pantheon'] }) }])],

  // CHTHONIAN — Gain 1 POWER on a GREAT OLD ONE in your oracle.
  chthonian: [influence([], [addPower(1, choose('Choose a GREAT OLD ONE in your oracle', { who: 'you', zones: ['oracle'], traits: ['GREAT OLD ONE'] }))])],

  // OLAUS WORMIUS — The next time you equip this turn, it costs 1 POWER less.
  olaus_wormius: [influence([], [{ type: 'rule', rule: { kind: 'nextEquipDiscount', amount: 1 }, duration: 'turn' }])],

  // KEZIAH MASON — Remove 1 POWER from Keziah: create a Cultist.
  keziah_mason: [influence([pay(1, self)], [{ type: 'createCharacter', token: CULTIST }])],

  // CARCOSA — Tire: gain 2 POWER on a god in your oracle.
  carcosa: [influence([tire(self)], [addPower(2, choose('Choose a god in your oracle', { who: 'you', zones: ['oracle'], god: true }))])],

  // CELAENO — Tire: +1 MAX POWER permanently to your SUMMONER.
  celaeno: [influence([tire(self)], [{ type: 'modify', maxPower: 1, permanent: true, target: choose('Choose your SUMMONER', { who: 'you', traits: ['SUMMONER'] }) }])],

  // ASYLUM — Tire: give MADMAN to your character. / Tire: +1 STRENGTH to your MADMAN.
  asylum: [
    influence([tire(self)], [{ type: 'modify', addTraits: ['MADMAN'], target: choose('Choose your character', { who: 'you' }) }]),
    influence([tire(self)], [{ type: 'modify', attack: 1, target: choose('Choose your MADMAN', { who: 'you', traits: ['MADMAN'] }) }]),
  ],

  // PLATEAU OF LENG — Tire: -2 MAX POWER to all characters until the next turn.
  plateau_of_leng: [influence([tire(self)], [{ type: 'modify', maxPower: -2, target: all({ zones: IN_PLAY }) }])],

  // MISKATONIC — Tire: look at the top of your design deck; a summon goes to your hand.
  miskatonic: [influence([tire(self)], [{ type: 'takeDesignTopIf', filter: { kinds: ['equipment'], slot: 'summon' } }])],

  // THE FALL OF INNSMOUTH — Tire all characters with 2 MAX POWER or less.
  the_fall_of_innsmouth: [reveal([{ type: 'tire', target: all({ maxMaxPower: 2, zones: IN_PLAY }) }])],

  // SUMMONING THE TINDALOS — Characters in pantheons and oracles lose their traits (except GOD) and become MADMEN this turn.
  summoning_the_tindalos: [reveal([{ type: 'modify', clearTraitsExcept: ['GOD', 'GODDESS'], addTraits: ['MADMAN'], target: all({ zones: ['pantheon', 'oracle'] }) }])],

  // THE TRAIL — This turn, equipment abilities can't be used.
  the_trail: [reveal([{ type: 'rule', rule: { kind: 'noAbilities', filter: { kinds: ['equipment'] } }, duration: 'turn' }])],

  // GREAT OLD ONE INVASION — This turn, mortals' abilities can't be used.
  great_old_one_invasion: [reveal([{ type: 'rule', rule: { kind: 'noAbilities', filter: { mortal: true } }, duration: 'turn' }])],

  // THE END OF THE AGE OF THE GODS — This turn, GODs' abilities can't be used.
  the_end_of_the_age_of_the_gods: [reveal([{ type: 'rule', rule: { kind: 'noAbilities', filter: { traits: ['GOD'] } }, duration: 'turn' }])],

  // NECRONOMICON — Tire X mortals you control: gain X POWER on a GREAT OLD ONE in your oracle.
  necronomicon: [
    influence(
      [tire({ choose: { who: 'you', mortal: true }, prompt: 'Choose mortals to tire', as: 'x', min: 1, max: 9 })],
      [{ type: 'addPower', amount: { countVar: 'x' }, target: choose('Choose a GREAT OLD ONE in your oracle', { who: 'you', zones: ['oracle'], traits: ['GREAT OLD ONE'] }) }],
    ),
  ],

  // BOOK OF EIBON — Destroy it: reorder one of your oracles.
  book_of_eibon: [influence([destroyCost(self)], [{ type: 'reorderOracle', target: choose('Choose one of your oracles', { who: 'you', zones: ORACLE_TOP, kinds: ANY_KIND }) }])],

  // CULTES DES GOULES — Destroy it: all players lose 1 POWER per event in their discard pile (maximum 3).
  cultes_des_goules: [
    confrontation([destroyCost(self)], [{ type: 'loseReserve', player: 'each', amount: { count: { who: 'you', zones: ['discard'], kinds: ['event'] }, max: 3 } }]),
  ],

  // CHARIOT OF NODENS — Move another player's character to the battlefield; that player picks the army.
  chariot_of_nodens: [confrontation([], [{ type: 'moveToBattlefieldOwnerPicksArmy', target: choose("Choose another player's character", { who: 'enemy', zones: ['pantheon'] }) }])],

  // DE VERMIS MYSTERIIS — Destroy it: this character gains POWER up to its MAX POWER.
  de_vermis_mysteriis: [confrontation([], [{ type: 'fillPower', target: carrier }, { type: 'destroy', target: self }])],

  // MASK — (static); Tire a MADMAN.
  mask: [null, confrontation([], [{ type: 'tire', target: choose('Choose a MADMAN to tire', { traits: ['MADMAN'] }) }])],

  // ELDER SIGN — Gain 1 POWER.
  elder_sign: [influence([], [gain(1)])],

  // YELLOW SIGN — Reduce a character's POWER down to its MAX POWER.
  yellow_sign: [influence([], [{ type: 'trimPower', target: choose('Choose a character', { zones: IN_PLAY }) }])],

  // CRYSTAL OF LENG — -2 MAX POWER to a character until the next turn.
  crystal_of_leng: [influence([], [{ type: 'modify', maxPower: -2, target: choose('Choose a character', { zones: IN_PLAY }) }])],

  // PLUTONIAN DRUG — Destroy it: MADMEN pay nothing to be assigned this turn.
  plutonian_drug: [influence([destroyCost(self)], [{ type: 'rule', rule: { kind: 'freeAssign', filter: { traits: ['MADMAN'] } }, duration: 'turn' }])],

  // SHINING TRAPEZOHEDRON — Move a resource from your discard to your pantheon, paying its cost from your reserve.
  shining_trapezohedron: [
    confrontation([], [{ type: 'moveToPantheon', payCost: 'reserve', target: choose('Choose a resource in your discard', { who: 'you', zones: ['discard'], kinds: ['resource'] }) }]),
  ],

  // ALHAZRED'S LAMP — Your character pays nothing to be assigned this turn.
  alhazreds_lamp: [influence([], [{ type: 'rule', rule: { kind: 'freeAssign' }, duration: 'turn', target: carrier }])],

  // INVASION — Destroy a resource.
  invasion: [confrontation([], [{ type: 'destroy', target: choose('Choose a resource to destroy', { kinds: ['resource'], zones: ['pantheon'] }) }])],

  // AT THE MOUNTAINS OF MADNESS — No more actions that move characters to or from the battlefield this turn.
  at_the_mountains_of_madness: [confrontation([], [{ type: 'rule', rule: { kind: 'noBattlefieldMoves' }, duration: 'turn' }])],

  // THE TREE — Gain 1 POWER for each god of your mythology you control.
  the_tree: [influence([], [gain({ count: { who: 'you', god: true, yourMythology: true, zones: IN_PLAY } })])],

  // POLARIS — Gain 1 POWER for each ORICHALCUM card you control.
  polaris: [influence([], [gain({ count: { who: 'you', traits: ['ORICHALCUM'], kinds: ANY_KIND, zones: IN_PLAY } })])],

  // DESTRUCTION — -1 STRENGTH to all GODs.
  destruction: [confrontation([], [{ type: 'modify', attack: -1, target: all({ traits: ['GOD'], zones: IN_PLAY }) }])],

  // LEGIONS OF THE TOMB — Create two Cultists.
  legions_of_the_tomb: [influence([], [{ type: 'createCharacter', token: CULTIST, count: 2 }])],

  // DEBT OF HONOR — Use an opposing resource's ability as if it were yours (that resource pays its cost).
  debt_of_honor: [influence([], [{ type: 'borrowAbility', from: choose("Choose an opponent's resource", { who: 'enemy', kinds: ['resource'], zones: ['pantheon'], hasAbility: true }) }])],

  // ECLIPSE — All players lose 1 POWER for each INFLUENCE action they play (this turn).
  eclipse: [influence([], [{ type: 'rule', rule: { kind: 'actionTax', phase: 'influence', who: 'all', pay: 'reserve' }, duration: 'turn' }])],

  // GATHERED SHADOWS — Every POWER gain is at most 1 until the next influence phase.
  gathered_shadows: [confrontation([], [{ type: 'rule', rule: { kind: 'gainCap', amount: 1 }, duration: 'untilYourNextInfluence' }])],

  // IN THE NIGHT OF TIME — This turn, pantheon abilities can't be used.
  in_the_night_of_time: [influence([], [{ type: 'rule', rule: { kind: 'noAbilities', pantheon: true }, duration: 'turn' }])],

  // INFERNAL POSSESSION — Permanently give DEMON to a character in a pantheon or an oracle.
  infernal_possession: [influence([], [{ type: 'modify', addTraits: ['DEMON'], permanent: true, target: choose('Choose a character', { zones: ['pantheon', 'oracle'] }) }])],

  // MI-GO — +1 STRENGTH to this character per resource in the opponent's pantheon (maximum 3).
  mi_go: [confrontation([], [{ type: 'modify', attack: { count: { who: 'enemy', kinds: ['resource'], zones: ['pantheon'] }, max: 3 }, target: payer }])],

  // NEW DRUG — Look at an opponent's hand.
  new_drug: [influence([], [{ type: 'lookAtHand' }])],

  // NYAR KNOCKS AT YOUR DOOR — The battle winner removes the ability of a pantheon.
  nyar_knocks_at_your_door: [influence([], [{ type: 'battleMode', mode: 'silencePantheon' }])],

  // RATS — -1 MAX POWER (permanent) to all characters on the battlefield.
  rats: [confrontation([], [{ type: 'modify', maxPower: -1, permanent: true, target: all({ zones: ['battlefield'] }) }])],

  // SLEEP CYCLE — Create up to three new oracles, each with a resource or character from your discard.
  sleep_cycle: [
    confrontation(
      [],
      [{ type: 'newOracle', each: true, from: { choose: { who: 'you', zones: ['discard'], kinds: ['resource', 'character'] }, prompt: 'Choose up to three cards', min: 1, max: 3 } }],
    ),
  ],

  // TENTACLES IN THE SHADOW — Remove or add 1 POWER on a GREAT OLD ONE.
  tentacles_in_the_shadow: [
    influence(
      [],
      [
        {
          type: 'choice',
          prompt: 'Tentacles in the Shadow',
          labels: ['Add 1 POWER', 'Remove 1 POWER'],
          branches: [
            [addPower(1, choose('Choose a GREAT OLD ONE', { traits: ['GREAT OLD ONE'], zones: IN_PLAY }))],
            [removePower(1, choose('Choose a GREAT OLD ONE', { traits: ['GREAT OLD ONE'], zones: IN_PLAY }))],
          ],
        },
      ],
    ),
  ],

  // THE AWAKENING — Gain 2 POWER on a god in your oracle.
  the_awakening: [influence([], [addPower(2, choose('Choose a god in your oracle', { who: 'you', zones: ['oracle'], god: true }))])],

  // THE BEAST IN THE CAVE — Tire a mortal.
  the_beast_in_the_cave: [influence([], [{ type: 'tire', target: choose('Choose a mortal to tire', { mortal: true }) }])],

  // THE CATS OF ULTHAR — Choose a character; nothing can choose it this turn.
  the_cats_of_ulthar: [influence([], [{ type: 'untargetable', target: choose('Choose a character to protect', { zones: IN_PLAY }) }])],

  // THE CRYPT — Discard an unrevealed card from an oracle.
  the_crypt: [influence([], [{ type: 'discardOracleTop', target: choose('Choose a face-down oracle card', { zones: ['oracleHidden'] }) }])],

  // THE HAUNTER OF THE DARK — Return an equipment to its owner's hand.
  the_haunter_of_the_dark: [influence([], [{ type: 'returnToHand', target: choose('Choose an equipment', { kinds: ['equipment'], zones: IN_PLAY }) }])],

  // THE HOUND — +1 STRENGTH to your character per event in the opponent's discard (maximum 3).
  the_hound: [confrontation([], [{ type: 'modify', attack: { count: { who: 'enemy', zones: ['discard'], kinds: ['event'] }, max: 3 }, target: payer }])],

  // THE WHITE SHIP — Gain 1 POWER per resource in your pantheon (maximum 3).
  the_white_ship: [influence([], [gain({ count: { who: 'you', kinds: ['resource'], zones: ['pantheon'] }, max: 3 })])],

  // CUNNING FORTUNE (binder batch of 2026-12-10) — CONFRONTATION: Discard a card; draw two cards.
  cunning_fortune: [confrontation([{ type: 'discard', target: choose('Discard a card', {}) }], [{ type: 'draw', amount: 2 }])],
};
