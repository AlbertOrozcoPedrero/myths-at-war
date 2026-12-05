/** A pseudo-random number in [0, 1) from a card id and an index, so a card always burns the same way. */
export function rand(id: string, i: number): number {
  let h = 2166136261 ^ i;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** Where a card's burn starts (0..1 across and down, near an edge) and the seed of its pattern. */
export function burnSeed(id: string): { seed: number; origin: [number, number] } {
  const side = Math.floor(rand(id, 7) * 4);
  const along = 0.2 + rand(id, 8) * 0.6;
  const origin: [number, number] = side === 0 ? [along, 0.9] : side === 1 ? [along, 0.1] : side === 2 ? [0.1, along] : [0.9, along];
  return { seed: rand(id, 9) * 10, origin };
}
