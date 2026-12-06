import type { HostInstance } from 'react-native';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const inWindow = (view: HostInstance) =>
  new Promise<Box | null>((resolve) => {
    try {
      view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
    } catch {
      resolve(null); // the view went away
    }
  });

/** Where these views are, relative to `origin` (the canvas's view), by key. Views that are gone are left out. */
export async function measureAll(origin: HostInstance, views: (readonly [string, HostInstance])[]): Promise<Map<string, Box>> {
  const [o, ...boxes] = await Promise.all([inWindow(origin), ...views.map(([, v]) => inWindow(v))]);
  const out = new Map<string, Box>();
  if (!o) return out;
  views.forEach(([key], i) => {
    const b = boxes[i];
    if (b) out.set(key, { ...b, x: b.x - o.x, y: b.y - o.y });
  });
  return out;
}

/** Where one view is on screen. */
export const windowBox = inWindow;
