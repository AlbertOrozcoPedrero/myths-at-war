import type { Phase } from '../engine';

export type SceneId = 'oracles' | 'pantheon' | 'battle';

export const SCENES: { id: SceneId; label: string }[] = [
  { id: 'oracles', label: 'Oracles' },
  { id: 'pantheon', label: 'Pantheons' },
  { id: 'battle', label: 'Battlefield' },
];

/** The scene the board shows by default during a phase. */
export function homeScene(phase: Phase): SceneId {
  switch (phase) {
    case 'oracle':
      return 'oracles';
    case 'confrontation':
    case 'gameOver':
      return 'battle';
    default:
      return 'pantheon';
  }
}

/** The scene next to `scene` in a swipe direction (clamped at the ends). */
export function neighbourScene(scene: SceneId, direction: -1 | 1): SceneId {
  const i = SCENES.findIndex((s) => s.id === scene);
  return SCENES[Math.min(SCENES.length - 1, Math.max(0, i + direction))].id;
}
