/**
 * The last numbers drawn for each card, including copies hidden in a ×N stack. A card that leaves its stack because
 * it changed mounts fresh; it starts from these, so its change still plays (a POWER float, the meditate swirl).
 */
const seen = new Map<string, { tired: boolean; power: number }>();

export function lastSeen(id: string): { tired: boolean; power: number } | undefined {
  return seen.get(id);
}

export function markSeen(id: string, tired: boolean, power: number) {
  seen.set(id, { tired, power });
}
