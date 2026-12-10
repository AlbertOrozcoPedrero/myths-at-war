import { CATALOG } from './catalog';

describe('card data coverage', () => {
  it('every printed INFLUENCE, CONFRONTATION and event ability is playable data', () => {
    const missing: string[] = [];
    for (const d of Object.values(CATALOG)) {
      if (d.unplayable) continue;
      (d.abilities ?? []).forEach((text, i) => {
        if (text.timing === 'static') return;
        if (!d.effects?.[i]) missing.push(`${d.id} ${d.name} [${i}] ${text.text}`);
        else if (d.effects[i]!.timing !== text.timing) missing.push(`${d.id} timing ${d.effects[i]!.timing} ≠ ${text.timing}`);
      });
    }
    expect(missing).toEqual([]);
  });

  it('lists the cards that are not playable yet (only the binder batch of 2026-12-10 is waiting)', () => {
    const left = Object.values(CATALOG).filter((d) => d.unplayable);
    console.log(`${left.length} cards not playable yet: ${left.map((d) => `${d.id} ${d.name}`).join(', ')}`);
    expect(left.length).toBeLessThanOrEqual(32);
  });
});
