import { CATALOG } from './catalog';
import { revisedTexts, textParts, titleCase } from './revisedText';

describe('revised card text', () => {
  test('writes the same effect the same way, from the card data', () => {
    expect(revisedTexts(CATALOG.monument)).toEqual(['{T}: give +1 STRENGTH to target friendly character on the battlefield.']);
    expect(revisedTexts(CATALOG.odin)).toEqual(['Ready target friendly Norse character.']);
    expect(revisedTexts(CATALOG.berkana)).toEqual(['Add 1 POWER to target friendly character in your pantheon.']);
    expect(revisedTexts(CATALOG.chimalli)).toEqual(['This character has the trait SUMMONER.']);
  });

  test('an ability with no phrase yet keeps its printed text (null), the others are still written', () => {
    expect(revisedTexts(CATALOG.thor)).toEqual([null, 'Tire target enemy character on the battlefield.']);
    expect(revisedTexts(CATALOG.death_of_the_firstborn)).toEqual([null]);
  });

  test('every card gets one entry per ability, and the writer never throws', () => {
    for (const def of Object.values(CATALOG)) expect(revisedTexts(def)).toHaveLength((def.abilities ?? []).length);
  });

  test('markup splits into words, keyword chips and the tire icon', () => {
    expect(textParts('{T}: [[Expulse]] it.')).toEqual([
      { kind: 'tire' },
      { kind: 'text', text: ': ' },
      { kind: 'keyword', text: 'Expulse' },
      { kind: 'text', text: ' it.' },
    ]);
    expect(titleCase("RUDRA'S ATTACK")).toBe("Rudra's Attack");
  });
});
