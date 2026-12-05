import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { CARD_ART } from './cardArt';

const done = new Set<string>();

/**
 * Loads the pictures of these cards into expo-image's memory and disk caches once, so the first time a
 * card is shown (drawn, revealed, opening the hand) it appears at once instead of loading and blinking.
 * Safe to call again: cards already loaded are skipped.
 */
export function preloadArt(defIds: Iterable<string>): void {
  const uris: string[] = [];
  for (const id of defIds) {
    const mod = CARD_ART[id];
    if (done.has(id) || mod === undefined) continue;
    done.add(id);
    const uri = uriOf(mod);
    if (uri) uris.push(uri);
  }
  if (uris.length) Image.prefetch(uris, 'memory-disk').catch(() => {});
}

/** A bundled picture's address: a number on phones, a path or `{ uri }` on the web. */
function uriOf(mod: unknown): string | null {
  if (typeof mod === 'number') return Asset.fromModule(mod).uri;
  if (typeof mod === 'string') return mod;
  if (mod && typeof mod === 'object' && 'uri' in mod && typeof mod.uri === 'string') return mod.uri;
  return null;
}
