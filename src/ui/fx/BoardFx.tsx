import { lazy, Suspense } from 'react';
import { loadSkia } from '../skia';

/** The canvas, loaded once Skia is ready (on the web its engine downloads first). */
const FxCanvas = lazy(() =>
  // A plain require, run only after loading: Skia's code must not run on the web before its engine is in.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadSkia().then(() => ({ default: (require('./FxCanvas') as typeof import('./FxCanvas')).default })),
);

/**
 * The board's Skia effects over the cards (ember trails, the battle clash). It fills its parent and never
 * takes touches. Until Skia is ready nothing shows.
 */
export function BoardFx() {
  return (
    <Suspense fallback={null}>
      <FxCanvas />
    </Suspense>
  );
}
