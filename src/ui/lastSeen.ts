/**
 * The last numbers drawn for each card, including copies hidden in a ×N stack. A card that leaves its stack because
 * it changed mounts fresh; it starts from these, so its change still plays (a POWER, STRENGTH or MAX POWER float, the
 * meditate swirl).
 */
export interface SeenNumbers {
  tired: boolean;
  power: number;
  attack?: number;
  maxPower?: number;
}

const seen = new Map<string, SeenNumbers>();

export function lastSeen(id: string): SeenNumbers | undefined {
  return seen.get(id);
}

export function markSeen(id: string, numbers: SeenNumbers) {
  seen.set(id, numbers);
}
