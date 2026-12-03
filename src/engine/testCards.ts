/**
 * Placeholder cards for engine tests and simulations. Not real game cards:
 * the real ERA I set will replace these.
 */
import { chooseEasyBotAction, type Bot } from './bot';
import type { CardCatalog, CardDef, Deck } from './types';

/**
 * Both sides played by the easy bot: its random moves reach more rules and card
 * combinations, and it is fast, so it suits the tests that sweep every card.
 */
export const EASY: [Bot, Bot] = [chooseEasyBotAction, chooseEasyBotAction];

const defs: CardDef[] = [
  { id: 't-pan-norse', kind: 'pantheon', name: 'Test Norse Realm', era: 1, mythology: 'norse', traits: [], startingReserve: 18 },
  { id: 't-pan-greek', kind: 'pantheon', name: 'Test Greek Realm', era: 1, mythology: 'greek', traits: [], startingReserve: 20 },

  { id: 't-warrior', kind: 'character', name: 'Test Warrior', era: 1, mythology: 'norse', traits: ['MORTAL', 'WARRIOR'], attack: 3, maxPower: 3, cost: 2, abilities: [{ timing: 'influence', text: 'A placeholder warrior ability.' }] },
  { id: 't-god', kind: 'character', name: 'Test God', era: 1, mythology: 'norse', traits: ['GOD'], attack: 5, maxPower: 5, cost: 4 },
  { id: 't-hero', kind: 'character', name: 'Test Hero', era: 1, mythology: 'greek', traits: ['MORTAL', 'WARRIOR'], attack: 4, maxPower: 3, cost: 3 },
  { id: 't-summoner', kind: 'character', name: 'Test Summoner', era: 1, mythology: 'greek', traits: ['MORTAL', 'SUMMONER'], attack: 2, maxPower: 4, cost: 3 },
  { id: 't-wanderer', kind: 'character', name: 'Test Wanderer', era: 1, mythology: 'gray', traits: ['MORTAL'], attack: 1, maxPower: 2, cost: 1 },
  { id: 't-shrine', kind: 'resource', name: 'Test Shrine', era: 1, mythology: 'gray', traits: [], cost: 2 },
  { id: 't-festival', kind: 'event', name: 'Test Festival', era: 1, mythology: 'gray', traits: ['FESTIVAL'] },

  { id: 't-sword', kind: 'equipment', name: 'Test Sword', era: 1, mythology: 'gray', traits: ['WEAPON'], slot: 'weapon', cost: 1, attack: 2, maxPower: 0 },
  { id: 't-shield', kind: 'equipment', name: 'Test Shield', era: 1, mythology: 'gray', traits: ['ARMOR'], slot: 'armor', cost: 1, attack: 0, maxPower: 2 },
  { id: 't-crown', kind: 'equipment', name: 'Test Crown', era: 1, mythology: 'gray', traits: [], slot: 'other', godsOnly: true, cost: 2, attack: 1, maxPower: 1, abilities: [{ timing: 'static', text: 'Can only be equipped to a God.' }] },
  { id: 't-spirit', kind: 'equipment', name: 'Test Spirit', era: 1, mythology: 'gray', traits: ['SUMMON'], slot: 'other', summon: true, cost: 2, attack: 3, maxPower: 0 },
  { id: 't-hammer', kind: 'equipment', name: 'Test Hammer', era: 1, mythology: 'norse', traits: ['WEAPON', 'NORSE'], requiresPantheon: true, slot: 'weapon', cost: 2, attack: 3, maxPower: 0 },
  { id: 't-rally', kind: 'action', name: 'Test Rally', era: 1, mythology: 'gray', traits: [], timing: 'influence', cost: 1 },
  { id: 't-era3', kind: 'action', name: 'Test Future', era: 3, mythology: 'gray', traits: [], timing: 'influence', cost: 1 },
];

export const TEST_CATALOG: CardCatalog = Object.fromEntries(defs.map((d) => [d.id, d]));

/** Repeats a list of card ids until it has `size` cards. */
const fill = (ids: string[], size: number) => Array.from({ length: size }, (_, i) => ids[i % ids.length]);

export function testDeck(pantheon: 't-pan-norse' | 't-pan-greek'): Deck {
  return {
    pantheon,
    gods: fill(['t-warrior', 't-god', 't-hero', 't-summoner', 't-wanderer', 't-shrine', 't-festival'], 20),
    design: fill(['t-sword', 't-shield', 't-crown', 't-spirit', 't-rally'], 30),
  };
}
