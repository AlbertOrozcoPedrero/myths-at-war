import type { HostInstance } from 'react-native';

/**
 * Cards on the board that a hand card can be dropped on: the board registers each card's view by id,
 * and a drag asks where the valid ones are on screen.
 */
const views = new Map<string, HostInstance>();

export function registerDropTarget(id: string, view: HostInstance | null) {
  if (view) views.set(id, view);
  else views.delete(id);
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where each of these cards is on screen now (cards not on the board are left out). */
export function measureTargets(ids: string[]): Promise<Map<string, Rect>> {
  return Promise.all(
    ids.map(
      (id) =>
        new Promise<[string, Rect] | null>((resolve) => {
          const view = views.get(id);
          if (!view) return resolve(null);
          view.measureInWindow((x, y, width, height) => resolve(width > 0 ? [id, { x, y, width, height }] : null));
        }),
    ),
  ).then((all) => new Map(all.filter((e): e is [string, Rect] => e !== null)));
}
