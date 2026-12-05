import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

let loading: Promise<void> | null = null;

/**
 * Makes Skia ready to draw. On the web its engine (`canvaskit.wasm`, copied to `public/` by
 * `npm run skia:web`) is downloaded once, the first time something needs it.
 */
export function loadSkia(): Promise<void> {
  loading ??= LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
  return loading;
}
