import type { StaticAbility } from '../../engine/effects/types';
import { CELTIC_STATICS } from './celtic';
import { ERA2_CLASSIC_STATICS } from './era2Classic';
import { HINDU_STATICS } from './hindu';
import { SUMERIAN_STATICS } from './sumerian';
import { NATIVE_STATICS } from './native';
import { VOODOO_STATICS } from './voodoo';

/**
 * Always-on abilities, by card id. "Can only be equipped to a god" and
 * "Costs X POWER less for …" are read from the card text in catalog.ts.
 * Not here yet: Camelot (KNIGHTS can't be controlled), since control effects are deferred.
 */
export const STATICS: Record<string, StaticAbility[]> = {
  // FENRIR — Cannot be equipped with weapons.
  fenrir: [{ type: 'noWeapons' }],
  // DVERGER — Cannot be moved from the battlefield.
  dverger: [{ type: 'immovableFromBattlefield' }],
  // INARI — Your characters with the trait ASHIGARU have +1 MAX POWER.
  inari: [{ type: 'aura', traits: ['ASHIGARU'], maxPower: 1 }],
  // HOUOU — Cannot be destroyed.
  houou: [{ type: 'indestructible' }],
  // SILVER SPEAR — This character has the trait ASHIGARU.
  silver_spear: [{ type: 'grantTraits', traits: ['ASHIGARU'] }],
  // ATLANTIS — At the end of the reorganization phase, remove 1 POWER from your reserve.
  atlantis: [{ type: 'reserveEachTurn', amount: -1 }],
  // MARKET OF THEBES — When you equip your weapons, their cost is reduced by 1 POWER.
  market_of_thebes: [{ type: 'weaponDiscount', amount: 1 }],
  // ATHENA'S OWL — This character has the trait SEER.
  athenas_owl: [{ type: 'grantTraits', traits: ['SEER'] }],
  // PEGASUS — This character has the traits WARRIOR and HERO.
  pegasus: [{ type: 'grantTraits', traits: ['WARRIOR', 'HERO'] }],
  // AMBROSIA — This character has the trait GOD.
  ambrosia: [{ type: 'grantTraits', traits: ['GOD'] }],
  // ARVAD — If it is the only character in its army, it has 0 STRENGTH.
  arvad: [{ type: 'aloneZeroAttack' }],
  // CHIMALLI — This character has the trait SUMMONER.
  chimalli: [{ type: 'grantTraits', traits: ['SUMMONER'] }],
  // IMSETY — Your transfers (distribution moves) increase by 1.
  imsety: [{ type: 'moves', who: 'you', amount: 1 }],
  // HAPY — All transfers (distribution moves) are reduced by 1.
  hapy: [{ type: 'moves', who: 'all', amount: -1 }],
  // HOWARD — Can be equipped with summons as if he had +3 MAX POWER.
  howard: [{ type: 'summonCapacity', amount: 3 }],
  // MASK — This character has the trait MADMAN.
  mask: [{ type: 'grantTraits', traits: ['MADMAN'] }],
  // BELENUS — Other players' actions (cards and abilities) cannot remove POWER from Belenus.
  belenus: [{ type: 'protected' }],
  // THE ORDER — You cannot gain POWER in your reserve. Your gods have -2 MAX POWER.
  the_order: [{ type: 'noReserveGain' }, { type: 'aura', god: true, maxPower: -2 }],
  // UNDERWORLD — All your characters with the trait DEMON cost 2 POWER less.
  underworld: [{ type: 'costDiscount', traits: ['DEMON'], amount: 2 }],
  // CAMELOT — Your KNIGHTs can't be controlled by another player.
  camelot: [{ type: 'uncontrollable', traits: ['KNIGHT'] }],
  // PULQUE — A character carrying Pulque can't use its printed abilities.
  pulque: [{ type: 'silenceCarrier' }],
  ...ERA2_CLASSIC_STATICS,
  ...CELTIC_STATICS,
  ...HINDU_STATICS,
  ...SUMERIAN_STATICS,
  ...NATIVE_STATICS,
  ...VOODOO_STATICS,
};
