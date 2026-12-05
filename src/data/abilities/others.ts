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
  KT001: [
    confrontation(
      [],
      [{ type: 'moveToBattlefield', fightsAsReady: true, target: choose('Choose your tired Celtic character', { who: 'you', mythology: 'celtic', tired: true, zones: ['pantheon'] }) }],
    ),
  ],

  // TIR NA NOG — +1 ATTACK to your DRUIDs.
  KT002: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['DRUID'] }) }])],

  // CAMELOT — (static); Drain two of your Celtic characters: gain the POWER removed, split among your characters.
  KT003: [
    null,
    influence(
      [drainCost({ choose: { who: 'you', mythology: 'celtic' }, prompt: 'Choose two of your Celtic characters to drain', min: 2, max: 2 })],
      [{ type: 'distribute', amount: { removed: true }, target: choose('Give 1 POWER to your character', { who: 'you' }) }],
    ),
  ],

  // DAGDA — Tire or ready a character.
  KC001: [
    confrontation(
      [],
      [
        {
          type: 'choice',
          prompt: 'Dagda',
          labels: ['Tire a character', 'Ready a character'],
          branches: [
            [{ type: 'tire', target: choose('Choose a character to tire', { tired: false, zones: IN_PLAY }) }],
            [{ type: 'ready', target: choose('Choose a character to ready', { tired: true, zones: IN_PLAY }) }],
          ],
        },
      ],
    ),
  ],

  // BETRAYAL OF VERCINGETORIX — The player with more characters gains the difference.
  KA001: [confrontation([], [{ type: 'gainReserve', player: 'each', amount: { lead: { zones: IN_PLAY } } }])],

  // THE ORDER — (static); -2 MAX POWER permanently to a GOD.
  XT001: [null, influence([], [{ type: 'modify', maxPower: -2, permanent: true, target: choose('Choose a god', { traits: ['GOD'] }) }])],

  // ENGWAR — Tire a DEMON.
  XC001: [influence([], [{ type: 'tire', target: choose('Choose a DEMON to tire', { traits: ['DEMON'], tired: false }) }])],

  // COUGER — Your characters can't be controlled by other players this turn.
  XC002: [influence([], [{ type: 'rule', rule: { kind: 'uncontrollable' }, duration: 'turn' }])],

  // GRIM'AGOR — +1 ATTACK to your CREATUREs.
  XC003: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['CREATURE'] }) }])],

  // DROBBIT — Look at a card in an opposing oracle; an event resolves as if it were yours, anything else stays face-down.
  XC004: [
    confrontation([], [{ type: 'peekOracle', resolveEventAsYours: true, target: choose("Choose an opponent's face-down oracle", { who: 'enemy', zones: ['oracleHidden'] }) }]),
  ],

  // ALEXANDER — Remove 1 POWER from Alexander: move an enemy back to its pantheon.
  XC005: [confrontation([pay(1, self)], [{ type: 'moveToPantheon', target: choose('Choose an enemy to send back', { who: 'enemy' }) }])],

  // THOREY — +1 ATTACK to your VALKYRIEs.
  XC006: [influence([], [{ type: 'modify', attack: 1, target: all({ who: 'you', traits: ['VALKYRIE'] }) }])],

  // MUORK — Copy the ability of a resource with cost 2 or less.
  XC007: [influence([], [{ type: 'copyAbility', from: choose('Choose a resource with cost 2 or less', { kinds: ['resource'], zones: ['pantheon'], maxCost: 2, hasAbility: true }), to: self }])],

  // COLOSSEUM — Tire: +1 ATTACK to one or two HEROes.
  XR001: [influence([tire(self)], [{ type: 'modify', attack: 1, target: { choose: { traits: ['HERO'] }, prompt: 'Choose one or two HEROes', min: 1, max: 2 } }])],

  // WESTMINSTER — Tire: remove 1 POWER from a character in a pantheon or an oracle.
  XR002: [influence([tire(self)], [removePower(1, choose('Choose a character', { zones: ['pantheon', 'oracle'] }))])],

  // KREMLIN — Tire: reveal the top card of an oracle.
  XR003: [influence([tire(self)], [{ type: 'revealOracle', target: choose('Choose a face-down oracle', { zones: ['oracleHidden'] }) }])],

  // SYDNEY OPERA HOUSE — Tire: the next event revealed is discarded without resolving.
  XR004: [influence([tire(self)], [{ type: 'rule', rule: { kind: 'nextEventCancelled' }, duration: 'permanent' }])],

  // THE END OF THE AGE OF MAN — Destroy your character in your pantheon: draw as many cards as its MAX POWER.
  XE001: [
    reveal([
      { type: 'destroy', target: choose('Choose your character in your pantheon', { who: 'you', zones: ['pantheon'] }, 'c') },
      { type: 'draw', amount: { stat: 'maxPower', of: it('c') } },
    ]),
  ],

  // ANNIHILATION — Destroy a drained mortal.
  UA002: [confrontation([], [{ type: 'destroy', target: choose('Choose a drained mortal to destroy', { mortal: true, drained: true }) }])],

  // PAIN AND LIFE — -X MAX POWER (max 3, not below 0) permanently to your summoner; it gains +X ATTACK.
  // X is at most 3 and at most the summoner's MAX POWER (it can't go below 0), so the ATTACK is always +X.
  UA003: [
    confrontation(
      [{ type: 'select', target: choose('Choose your summoner', { who: 'you', traits: ['SUMMONER'], zones: IN_PLAY }, 's') }],
      [
        { type: 'chooseNumber', prompt: 'Choose X', min: 0, max: { stat: 'maxPower', of: it('s'), max: 3 }, into: 'x' },
        { type: 'modify', maxPower: { number: 'x', negate: true }, permanent: true, target: it('s') },
        { type: 'modify', attack: { number: 'x' }, target: it('s') },
      ],
    ),
  ],

  // WILDFIRE — Remove 1 POWER from each character on the battlefield.
  UA004: [confrontation([], [removePower(1, all({ zones: ['battlefield'] }))])],

  // ABODE OF APSU — The battle winner may move a God from their discard to the pantheon, or gain 4 POWER.
  MA010: [influence([], [{ type: 'battleMode', mode: 'apsu' }])],

  // YONI — Name a card: cards with that name are cancelled this turn.
  HA008: [influence([], [{ type: 'silenceName' }])],
};
