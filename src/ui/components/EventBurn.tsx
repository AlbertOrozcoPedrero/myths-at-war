import { lazy, Suspense } from 'react';
import type { Animated } from 'react-native';
import type { CardDef } from '../../engine';
import { loadSkia } from '../skia';
import { CardFace } from './CardFace';

/** The shader, loaded once Skia is ready (on the web its engine downloads first). */
const FireCanvas = lazy(() =>
  // A plain require, run only after loading: Skia's code must not run on the web before its engine is in.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadSkia().then(() => ({ default: (require('../burn/FireCanvas') as typeof import('../burn/FireCanvas')).default })),
);

/**
 * A resolved event burning away like a photo held to a flame (`burn` 0 = whole card, 1 = gone): the
 * Skia shader in `burn/FireCanvas.tsx` draws the card and eats it along a ragged glowing front. Until
 * Skia is ready (the first time on the web), it shows the plain card.
 */
export function EventBurn({ burn, def, width, height }: { burn: Animated.Value; def: CardDef; width: number; height: number }) {
  return (
    <Suspense fallback={<CardFace def={def} width={width} />}>
      <FireCanvas def={def} width={width} height={height} burn={burn} />
    </Suspense>
  );
}
