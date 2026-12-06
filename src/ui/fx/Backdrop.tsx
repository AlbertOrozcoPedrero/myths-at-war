import { lazy, Suspense } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Mythology } from '../../engine';
import { loadSkia } from '../skia';

/** The canvas, loaded once Skia is ready (on the web its engine downloads first). */
const BackdropCanvas = lazy(() =>
  // A plain require, run only after loading: Skia's code must not run on the web before its engine is in.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadSkia().then(() => ({ default: (require('./BackdropCanvas') as typeof import('./BackdropCanvas')).default })),
);

/**
 * The board's background behind the scene and the hand shelf (see `BackdropCanvas`). It never takes
 * touches. Until Skia is ready the board shows its plain color.
 */
export function Backdrop(props: { width: number; height: number; sceneHeight: number; myMyth: Mythology; oppMyth: Mythology }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Suspense fallback={null}>
        <BackdropCanvas {...props} />
      </Suspense>
    </View>
  );
}
