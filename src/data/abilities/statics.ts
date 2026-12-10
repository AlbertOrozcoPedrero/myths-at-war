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
  NC010: [{ type: 'noWeapons' }],
  // DVERGER — Cannot be moved from the battlefield.
  NC016B: [{ type: 'immovableFromBattlefield' }],
  // INARI — Your characters with the trait ASHIGARU have +1 MAX POWER.
  JC015: [{ type: 'aura', traits: ['ASHIGARU'], maxPower: 1 }],
  // HOUOU — Cannot be destroyed.
  JC016: [{ type: 'indestructible' }],
  // SILVER SPEAR — This character has the trait ASHIGARU.
  JQ003: [{ type: 'grantTraits', traits: ['ASHIGARU'] }],
  // ATLANTIS — At the end of the reorganization phase, remove 1 POWER from your reserve.
  GT002: [{ type: 'reserveEachTurn', amount: -1 }],
  // MARKET OF THEBES — When you equip your weapons, their cost is reduced by 1 POWER.
  GR002: [{ type: 'weaponDiscount', amount: 1 }],
  // ATHENA'S OWL — This character has the trait SEER.
  GQ012: [{ type: 'grantTraits', traits: ['SEER'] }],
  // PEGASUS — This character has the traits WARRIOR and HERO.
  GQ001: [{ type: 'grantTraits', traits: ['WARRIOR', 'HERO'] }],
  // AMBROSIA — This character has the trait GOD.
  GQ002: [{ type: 'grantTraits', traits: ['GOD'] }],
  // ARVAD — If it is the only character in its army, it has 0 STRENGTH.
  AC014: [{ type: 'aloneZeroAttack' }],
  // CHIMALLI — This character has the trait SUMMONER.
  AQ003: [{ type: 'grantTraits', traits: ['SUMMONER'] }],
  // IMSETY — Your transfers (distribution moves) increase by 1.
  EQ002: [{ type: 'moves', who: 'you', amount: 1 }],
  // HAPY — All transfers (distribution moves) are reduced by 1.
  EQ004: [{ type: 'moves', who: 'all', amount: -1 }],
  // HOWARD — Can be equipped with summons as if he had +3 MAX POWER.
  CC015: [{ type: 'summonCapacity', amount: 3 }],
  // MASK — This character has the trait MADMAN.
  CQ006: [{ type: 'grantTraits', traits: ['MADMAN'] }],
  // BELENUS — Other players' actions (cards and abilities) cannot remove POWER from Belenus.
  KC002: [{ type: 'protected' }],
  // THE ORDER — You cannot gain POWER in your reserve. Your gods have -2 MAX POWER.
  XT001: [{ type: 'noReserveGain' }, { type: 'aura', god: true, maxPower: -2 }],
  // UNDERWORLD — All your characters with the trait DEMON cost 2 POWER less.
  XT002: [{ type: 'costDiscount', traits: ['DEMON'], amount: 2 }],
  // CAMELOT — Your KNIGHTs can't be controlled by another player.
  KT003: [{ type: 'uncontrollable', traits: ['KNIGHT'] }],
  // PULQUE — A character carrying Pulque can't use its printed abilities.
  AQ007: [{ type: 'silenceCarrier' }],
  ...ERA2_CLASSIC_STATICS,
  ...CELTIC_STATICS,
  ...HINDU_STATICS,
  ...SUMERIAN_STATICS,
  ...NATIVE_STATICS,
  ...VOODOO_STATICS,
};
