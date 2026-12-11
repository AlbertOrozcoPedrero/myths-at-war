import {
  all,
  choose,
  confrontation,
  drainCost,
  IN_PLAY,
  influence,
  it,
  pay,
  removePower,
  reveal,
  self,
  tire,
  type CardAbilities,
} from './helpers';

/** Celtic, gray and unaligned cards, aligned with each card's printed abilities. */
export const OTHERS: Record<string, CardAbilities> = {
  // VOLGDANU — Move a tired Celtic character to the battlefield; it fights as if ready.
  volgdanu: [
    confrontation(
      [],
      [{ type: 'moveToBattlefield', fightsAsReady: true, target: choose('Choose your tired Celtic character', { who: 'you', mythology: 'celtic', tired: true, zones: ['pantheon'] }) }],
    ),
  ],

  // TIR NA NOG — +1 STRENGTH to your DRUIDs.
  tir_na_nog: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['DRUID'] }) }])],

  // CAMELOT — (static); Drain two of your Celtic characters: gain the POWER removed, split among your characters.
  camelot: [
    null,
    influence(
      [drainCost({ choose: { who: 'you', mythology: 'celtic' }, prompt: 'Choose two of your Celtic characters to drain', min: 2, max: 2 })],
      [{ type: 'distribute', amount: { removed: true }, target: choose('Give 1 POWER to your character', { who: 'you' }) }],
    ),
  ],

  // DAGDA — Tire or ready a character.
  dagda: [
    confrontation(
      [],
      [
        {
          type: 'choice',
          prompt: 'Dagda',
          labels: ['Tire a character', 'Ready a character'],
          branches: [
            [{ type: 'tire', target: choose('Choose a character to tire', { zones: IN_PLAY }) }],
            [{ type: 'ready', target: choose('Choose a character to ready', { zones: IN_PLAY }) }],
          ],
        },
      ],
    ),
  ],

  // BETRAYAL OF VERCINGETORIX — The player with more characters gains the difference.
  betrayal_of_vercingetorix: [confrontation([], [{ type: 'gainReserve', player: 'each', amount: { lead: { zones: IN_PLAY } } }])],

  // THE ORDER — (static); -2 MAX POWER permanently to a GOD.
  the_order: [null, influence([], [{ type: 'modify', maxPower: -2, permanent: true, target: choose('Choose a god', { traits: ['GOD'] }) }])],

  // ENGWAR — Tire a DEMON.
  engwar: [influence([], [{ type: 'tire', target: choose('Choose a DEMON to tire', { traits: ['DEMON'] }) }])],

  // COUGER — Your characters can't be controlled by other players this turn.
  couger: [influence([], [{ type: 'rule', rule: { kind: 'uncontrollable' }, duration: 'turn' }])],

  // GRIM'AGOR — +1 STRENGTH to your CREATUREs.
  grimagor: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['CREATURE'] }) }])],

  // DROBBIT — Look at a card in an opposing oracle; an event resolves as if it were yours, anything else stays face-down.
  drobbit: [
    confrontation([], [{ type: 'peekOracle', resolveEventAsYours: true, target: choose("Choose an opponent's face-down oracle", { who: 'enemy', zones: ['oracleHidden'] }) }]),
  ],

  // ALEXANDER — Remove 1 POWER from Alexander: move an enemy back to its pantheon.
  alexander: [confrontation([pay(1, self)], [{ type: 'moveToPantheon', target: choose('Choose an enemy to send back', { who: 'enemy' }) }])],
  // MUORK — Copy the ability of a resource with cost 2 or less.
  muork: [influence([], [{ type: 'copyAbility', from: choose('Choose a resource with cost 2 or less', { kinds: ['resource'], zones: ['pantheon'], maxCost: 2, hasAbility: true }), to: self }])],

  // COLOSSEUM — Tire: +1 STRENGTH to one or two HEROes.
  colosseum: [influence([tire(self)], [{ type: 'modify', attack: 1, target: { choose: { traits: ['HERO'] }, prompt: 'Choose one or two HEROes', min: 1, max: 2 } }])],

  // WESTMINSTER — Tire: remove 1 POWER from a character in a pantheon or an oracle.
  westminster: [influence([tire(self)], [removePower(1, choose('Choose a character', { zones: ['pantheon', 'oracle'] }))])],

  // KREMLIN — Tire: reveal the top card of an oracle.
  kremlin: [influence([tire(self)], [{ type: 'revealOracle', target: choose('Choose a face-down oracle', { zones: ['oracleHidden'] }) }])],

  // SYDNEY OPERA HOUSE — Tire: the next event revealed is discarded without resolving.
  sydney_opera_house: [influence([tire(self)], [{ type: 'rule', rule: { kind: 'nextEventCancelled' }, duration: 'permanent' }])],

  // THE END OF THE AGE OF MAN — Destroy your character in your pantheon: draw as many cards as its MAX POWER.
  the_end_of_the_age_of_man: [
    reveal([
      { type: 'destroy', target: choose('Choose your character in your pantheon', { who: 'you', zones: ['pantheon'] }, 'c') },
      { type: 'draw', amount: { stat: 'maxPower', of: it('c') } },
    ]),
  ],
  // PAIN AND LIFE — -X MAX POWER (max 3, not below 0) permanently to your summoner; it gains +X STRENGTH.
  // X is at most 3 and at most the summoner's MAX POWER (it can't go below 0), so the STRENGTH is always +X.
  pain_and_life: [
    confrontation(
      [{ type: 'select', target: choose('Choose your summoner', { who: 'you', traits: ['SUMMONER'], zones: IN_PLAY }, 's') }],
      [
        { type: 'chooseNumber', prompt: 'Choose X', min: 0, max: { stat: 'maxPower', of: it('s'), max: 3 }, into: 'x' },
        { type: 'modify', maxPower: { number: 'x', negate: true }, permanent: true, target: it('s') },
        { type: 'modify', attack: { number: 'x' }, target: it('s') },
      ],
    ),
  ],
  // ABODE OF APSU — The battle winner may move a God from their discard to the pantheon, or gain 4 POWER.
  abode_of_apsu: [influence([], [{ type: 'battleMode', mode: 'apsu' }])],

  // YONI — Name a card: cards with that name are cancelled this turn.
  yoni: [influence([], [{ type: 'silenceName' }])],
};
