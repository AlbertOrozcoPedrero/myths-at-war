import type { CardFilter, Cost, StaticAbility, Target } from '../../engine/effects/types';
import {
  ANY_KIND,
  carrier,
  choose,
  confrontation,
  destroyCost,
  gain,
  IN_PLAY,
  influence,
  it,
  payer,
  reveal,
  self,
  type CardAbilities,
} from './helpers';

/** A voodoo counter in play; `on` = only the counters on that character. */
const counter = (on?: Target): CardFilter => ({ kinds: ['equipment'], name: 'VOODOO COUNTER', zones: IN_PLAY, ...(on ? { on } : {}) });
/** "Remove a voodoo counter (from that character)": destroy the counter token. */
const removeCounter = (on?: Target): Cost => destroyCost(choose('Choose a voodoo counter to remove', counter(on)));
/** A card in any discard pile (gods or design). */
const IN_DISCARD: CardFilter = { kinds: ANY_KIND, zones: ['discard', 'designDiscard'] };

/** ERA II abilities, aligned with each card's printed abilities. null = not playable yet. */
export const VOODOO: Record<string, CardAbilities> = {
  // CITY OF KAPKO — INFLUENCE: Move a card from an opponent's discard pile to your exile: gain 1 POWER.
  city_of_kapko: [
    influence([], [{ type: 'exile', to: 'you', target: choose("Choose a card in an opponent's discard pile", { ...IN_DISCARD, who: 'enemy' }) }, gain(1)]),
  ],

  // THE CROSSROADS — INFLUENCE: Put a voodoo counter on an enemy character.
  the_crossroads: [influence([], [{ type: 'voodoo', amount: 1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // GHEDE — CONFRONTATION: Remove two voodoo counters from a character: destroy that character.
  // Choosing a character with 2+ counters and destroying it removes its counters with it (same result).
  ghede: [
    confrontation(
      [{ type: 'select', target: choose('Choose a character with at least two voodoo counters', { minCounters: 2 }, 'x') }],
      [{ type: 'destroy', target: it('x') }],
    ),
  ],

  // DAMBALLA WEDO — CONFRONTATION: Tire up to two characters with at least one voodoo counter.
  damballa_wedo: [
    confrontation([], [{ type: 'tire', target: { choose: { minCounters: 1 }, prompt: 'Choose up to two characters with a voodoo counter', min: 0, max: 2 } }]),
  ],

  // ERZULIE FREDA — CONFRONTATION: Put two voodoo counters on an enemy character.
  erzulie_freda: [confrontation([], [{ type: 'voodoo', amount: 2, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // PAPA LEGBA — CONFRONTATION: Destroy your mortal: gain POWER equal to its cost in your reserve or in your oracle.
  papa_legba: [
    confrontation(
      [destroyCost(choose('Choose your mortal to destroy', { who: 'you', mortal: true }, 'm'))],
      [
        {
          type: 'choice',
          prompt: 'Where does the POWER go?',
          labels: ['Your reserve', 'A card in your oracle'],
          branches: [
            [gain({ stat: 'cost', of: it('m') })],
            [{ type: 'addPower', amount: { stat: 'cost', of: it('m') }, target: choose('Choose a card in your oracle', { who: 'you', zones: ['oracle'], kinds: ['character', 'resource'] }) }],
          ],
        },
      ],
    ),
  ],

  // AGWE — INFLUENCE: Remove a voodoo counter from a character: move it to the battlefield.
  agwe: [
    influence(
      [{ type: 'select', target: choose('Choose a character with a voodoo counter in a pantheon', { minCounters: 1, zones: ['pantheon'] }, 'x') }, removeCounter(it('x'))],
      [{ type: 'moveToBattlefield', target: it('x') }],
      { movesFighters: true },
    ),
  ],

  // AYIZAN — CONFRONTATION: Gain 1 POWER for each event in your exile.
  ayizan: [confrontation([], [gain({ count: { who: 'you', zones: ['exile'], kinds: ['event'] } })])],

  // BARON SAMEDI — INFLUENCE: Gain 1 POWER for each character in your exile.
  baron_samedi: [influence([], [gain({ count: { who: 'you', zones: ['exile'], kinds: ['character'] } })])],

  // MAMAN BRIGITTE — CONFRONTATION: Move a character from your exile to your pantheon.
  maman_brigitte: [confrontation([], [{ type: 'moveToPantheon', target: choose('Choose a character in your exile', { who: 'you', zones: ['exile'] }) }])],

  // AGAOU — CONFRONTATION: Move a drained mortal to your exile.
  agaou: [confrontation([], [{ type: 'exile', to: 'you', target: choose('Choose a drained mortal', { mortal: true, drained: true }) }])],

  // DON PEDRO — CONFRONTATION: Remove a voodoo counter: your God in your oracle gains 2 POWER.
  don_pedro: [
    confrontation([removeCounter()], [{ type: 'addPower', amount: 2, target: choose('Choose your God in your oracle', { who: 'you', zones: ['oracle'], god: true }) }]),
  ],

  // JEREZ HOUGAN — INFLUENCE: Put a card from a discard pile into your exile.
  jerez_hougan: [influence([], [{ type: 'exile', to: 'you', target: choose('Choose a card in a discard pile', IN_DISCARD) }])],

  // JOSEPH DANGER — INFLUENCE: Move a voodoo counter from one character to another.
  joseph_danger: [
    influence(
      [],
      [{ type: 'moveEquipment', equipment: choose('Choose a voodoo counter to move', counter()), to: choose('Choose the character that gets it', {}) }],
    ),
  ],

  // FILOMEZ — CONFRONTATION: Give -1 STRENGTH to an enemy character.
  filomez: [confrontation([], [{ type: 'modify', attack: -1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // LENGLENSOU — CONFRONTATION: Tire a character with at least one voodoo counter.
  lenglensou: [confrontation([], [{ type: 'tire', target: choose('Choose a character with a voodoo counter', { minCounters: 1 }) }])],

  // MAMBO — INFLUENCE: Gain 1 POWER for each resource in your exile.
  mambo: [influence([], [gain({ count: { who: 'you', zones: ['exile'], kinds: ['resource'] } })])],

  // OGOUN — INFLUENCE: Remove a voodoo counter: give +2 STRENGTH and 1 POWER to Ogoun.
  ogoun: [influence([removeCounter()], [{ type: 'modify', attack: 2, target: self }, { type: 'addPower', amount: 1, target: self }])],

  // BELIE BELCAN — CONFRONTATION: Give +1 STRENGTH to Belie Belcan for each Demon in the enemy army.
  belie_belcan: [confrontation([], [{ type: 'modify', attack: { count: { who: 'enemy', zones: ['battlefield'], traits: ['DEMON'] } }, target: self }])],

  // INVOCANTE — INFLUENCE: Destroy Invocante: move a mortal from your exile to your pantheon.
  invocante: [influence([destroyCost(self)], [{ type: 'moveToPantheon', target: choose('Choose a mortal in your exile', { who: 'you', zones: ['exile'], mortal: true }) }])],

  // PAPA LEGBA'S HOUSE — CONFRONTATION: Choose a character with at least 4 voodoo counters and destroy them;
  //   take control of that character and return it at the end of CONFRONTATION.
  papa_legbas_house: [
    confrontation(
      [{ type: 'select', target: choose('Choose a character with at least 4 voodoo counters', { who: 'enemy', minCounters: 4 }, 'x') }],
      [
        { type: 'destroy', target: { all: counter(it('x')) } },
        { type: 'takeControl', until: 'confrontation', target: it('x') },
      ],
    ),
  ],

  // SUMMONING CIRCLE — CONFRONTATION: Put a card from a discard pile into its controller's exile. (No tire: once per turn.)
  summoning_circle: [confrontation([], [{ type: 'exile', to: 'owner', target: choose('Choose a card in a discard pile', IN_DISCARD) }])],

  // THE CEMETERY — INFLUENCE: Put a voodoo counter on a character. (No tire: once per turn.)
  the_cemetery: [influence([], [{ type: 'voodoo', amount: 1, target: choose('Choose a character', {}) }])],

  // SALE OF THE SOUL — Give +2 STRENGTH and 2 POWER to your character; if it is assigned, destroy it at the end of this turn.
  sale_of_the_soul: [
    reveal([
      { type: 'modify', attack: 2, target: choose('Choose your character', { who: 'you' }, 'x') },
      { type: 'addPower', amount: 2, target: it('x') },
      { type: 'destroyAtEndOfTurn', ifAssigned: true, target: it('x') },
    ]),
  ],

  // SOUL TRANSFER — Your character becomes an exact copy of an enemy character.
  soul_transfer: [
    reveal([
      { type: 'becomeCopy', target: choose('Choose your character', { who: 'you' }), from: choose('Choose an enemy character to copy', { who: 'enemy' }) },
    ]),
  ],

  // TRANSFORMATION INTO GROS-BON-ANGE — CONFRONTATION actions have an additional cost of discarding a card.
  transformation_into_gros_bon_ange: [reveal([{ type: 'rule', rule: { kind: 'discardTax', phase: 'confrontation' }, duration: 'turn' }])],

  // DJAKOU — INFLUENCE: Actions that target this character cost 1 POWER more.
  djakou: [influence([], [{ type: 'rule', rule: { kind: 'targetTax', amount: 1 }, target: carrier, duration: 'turn' }])],

  // GRIS-GRIS — INFLUENCE: Destroy Gris-Gris: other players can't remove POWER from your reserve during this phase.
  gris_gris: [influence([destroyCost(self)], [{ type: 'rule', rule: { kind: 'reserveProtected', phase: 'influence' }, duration: 'turn' }])],

  // RITUAL DAGGER — INFLUENCE: Pay the POWER cost of your next INFLUENCE action from this character's POWER.
  ritual_dagger: [influence([], [{ type: 'rule', rule: { kind: 'payNextFromCard' }, target: carrier, duration: 'turn' }])],

  // THE GRIMOIRE — INFLUENCE: Put a card from a discard pile into your exile.
  the_grimoire: [influence([], [{ type: 'exile', to: 'you', target: choose('Choose a card in a discard pile', IN_DISCARD) }])],

  // OFFERINGS — INFLUENCE: Destroy Offerings: immediately use an ability of an enemy character or resource as if it were yours.
  offerings: [
    influence(
      [destroyCost(self)],
      [{ type: 'borrowAbility', from: choose('Choose an enemy character or resource', { who: 'enemy', kinds: ['character', 'resource'], zones: IN_PLAY, hasAbility: true }) }],
    ),
  ],

  // SOUL BINDING — CONFRONTATION: Move an enemy character to the battlefield.
  soul_binding: [
    confrontation([], [{ type: 'moveToBattlefield', target: choose('Choose an enemy character in the pantheon', { who: 'enemy', zones: ['pantheon'] }) }], {
      movesFighters: true,
    }),
  ],

  // VOODOO VEVE — INFLUENCE: Put a voodoo counter on an enemy character.
  voodoo_veve: [influence([], [{ type: 'voodoo', amount: 1, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // ---- Design cards (played from the hand) ----

  // BODILY WEAKNESS — CONFRONTATION: Give -1 STRENGTH to a character for each voodoo counter it has equipped.
  bodily_weakness: [
    confrontation([], [{ type: 'modify', attack: { counters: it('x'), negate: true }, target: choose('Choose a character with voodoo counters', { minCounters: 1 }, 'x') }]),
  ],

  // BODY CONTROL — CONFRONTATION: Remove 1 voodoo counter from a character: immediately use its ability as if it were yours.
  body_control: [
    confrontation(
      [{ type: 'select', target: choose('Choose a character with a voodoo counter', { minCounters: 1, hasAbility: true }, 'x') }, removeCounter(it('x'))],
      [{ type: 'borrowAbility', from: it('x') }],
    ),
  ],

  // CALL OF THE ZOMBIE — INFLUENCE: Choose a character: it doesn't ready until the next REORGANIZATION.
  call_of_the_zombie: [influence([], [{ type: 'mark', as: 'cantReady', target: choose('Choose a character', {}) }])],

  // DENIAL OF WILL — INFLUENCE: Choose a character with at least 2 voodoo counters: tire it at the end of INFLUENCE.
  denial_of_will: [
    influence(
      [{ type: 'select', target: choose('Choose a character with at least 2 voodoo counters', { minCounters: 2 }, 'x') }],
      [{ type: 'rule', rule: { kind: 'tireAtEndOfInfluence' }, target: it('x'), duration: 'turn' }],
    ),
  ],

  // GROS-BON-ANGE — INFLUENCE: The player who wins the next CONFRONTATION permanently increases their transfers by 1.
  gros_bon_ange: [influence([], [{ type: 'rule', rule: { kind: 'winnerGainsMoves', amount: 1 }, duration: 'turn' }])],

  // KALFU'S SMILE — CONFRONTATION: Give +1 STRENGTH to your character for each character in play with at least 1 voodoo counter.
  kalfus_smile: [confrontation([], [{ type: 'modify', attack: { count: { zones: IN_PLAY, minCounters: 1 } }, target: payer }])],

  // SOGBO AND BADE — INFLUENCE: Tire your character: put 2 voodoo counters on a character.
  sogbo_and_bade: [influence([{ type: 'tire', target: choose('Choose your character to tire', { who: 'you' }) }], [{ type: 'voodoo', amount: 2, target: choose('Choose a character', {}) }])],

  // TI-BON-ANGE — CONFRONTATION: Remove 2 POWER from an enemy character.
  ti_bon_ange: [confrontation([], [{ type: 'removePower', amount: 2, target: choose('Choose an enemy character', { who: 'enemy' }) }])],

  // YORUBA TRADITION (NEWS) — static: Characters that enter play from this oracle enter with a voodoo counter.
  //   INFLUENCE: Put this card on an oracle permanently.
  yoruba_tradition: [null, influence([], [{ type: 'putOnOracle', oracle: choose('Choose an oracle', { who: 'any', zones: ['oracle', 'oracleHidden'], kinds: ANY_KIND }) }])],
};

/** Always-on abilities of these cards. */
export const VOODOO_STATICS: Record<string, StaticAbility[]> = {
  yoruba_tradition: [{ type: 'oracleVoodoo' }],
};
