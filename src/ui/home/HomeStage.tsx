import { lazy, Suspense, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { CONFIG } from '../../config';
import { CARD_ART } from '../cardArt';
import { loadSkia } from '../skia';
import { nextGod, type HomeCard, type HomeShow, type Side } from './homeShow';

const native = Platform.OS !== 'web';

/** Skia's drawing, loaded once Skia is ready (on the web its engine downloads first). */
const GodCanvas = lazy(() =>
  // A plain require, run only after loading: Skia's code must not run on the web before its engine is in.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadSkia().then(() => ({ default: (require('./GodCanvas') as typeof import('./GodCanvas')).default })),
);

/** Which god shows on each side; while set, that side stops changing (the editor uses it). */
export type HomeHold = { left?: number; right?: number };

/**
 * The top of the main screen: a god on each side, blended into each other in the middle. Each side picks one
 * at random from its own list (`show`) when the screen opens, and keeps it (the user's call, 2026-12-08: no
 * loop, it cost battery). Two gods of the same mythology never face each other (see nextGod). Changing
 * `restart` picks again. While `active` is false (the screen is covered by another) nothing is drawn or loaded,
 * and coming back picks a new pair.
 */
export function HomeStage({ width, height, show, hold, restart = 0, active = true }: { width: number; height: number; show: HomeShow; hold?: HomeHold; restart?: number; active?: boolean }) {
  if (!active) return <View style={{ width, height }} pointerEvents="none" />;
  // A new `restart` remounts the stage, so it picks a new pair.
  return <Stage key={restart} width={width} height={height} show={show} hold={hold} />;
}

function Stage({ width, height, show, hold }: { width: number; height: number; show: HomeShow; hold?: HomeHold }) {
  // The pair, picked once: the right god first, then a left one of another mythology.
  const [pick] = useState(() => {
    const right = nextGod(show.right, -1, undefined, new Set());
    const left = nextGod(show.left, -1, show.right[right]?.id, new Set());
    return { left, right };
  });
  const props = { width, height, show };
  return (
    <View style={{ width, height }} pointerEvents="none">
      {/* The right god first, so the left one's fading edge lies over it. */}
      <SideShow side="right" at={hold?.right ?? pick.right} {...props} />
      <SideShow side="left" at={hold?.left ?? pick.left} {...props} />
    </View>
  );
}

let nextKey = 0;

/** One side's god; when `at` changes (the editor), the new one fades in over the old one. */
function SideShow({ side, width, height, show, at }: { side: Side; width: number; height: number; show: HomeShow; at: number }) {
  const cards = show[side];
  const count = cards.length;
  // The god showing (its place in the list) and the ones fading under it; keys are unique per appearance.
  const [state, setState] = useState(() => ({ at, key: nextKey++, leaving: [] as { card: HomeCard; key: number }[] }));
  if (state.at !== at) {
    const old = cards[Math.min(state.at, count - 1)];
    setState({ at, key: nextKey++, leaving: old && state.at >= 0 ? [...state.leaving, { card: old, key: state.key }] : state.leaving });
  }

  const layerW = width * CONFIG.ui.homeGodWidth;
  const now = count > 0 ? cards[Math.min(state.at, count - 1)] : null;
  const layer = (card: HomeCard, key: number, leaving: boolean) => (
    <GodLayer
      key={key}
      side={side}
      leaving={leaving}
      width={layerW}
      height={height}
      card={card}
      fadeMs={show.fadeMs}
      onGone={() => setState((s) => ({ ...s, leaving: s.leaving.filter((l) => l.key !== key) }))}
    />
  );
  // One list, so the god showing keeps its layer (and its fade) when it starts leaving.
  return <>{[...state.leaving.map((l) => layer(l.card, l.key, true)), ...(now ? [layer(now, state.key, false)] : [])]}</>;
}

/**
 * One god: coming in, it fades in and slides a little from its outer edge, over the god it replaces;
 * leaving, it fades out the same way at the same time (a crossfade), then is removed.
 */
function GodLayer({ side, leaving, width, height, card, fadeMs, onGone }: {
  side: Side;
  leaving: boolean;
  width: number;
  height: number;
  card: HomeCard;
  fadeMs: number;
  onGone: () => void;
}) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // Coming in: fade in from 0 to 1. Leaving: fade back out to 0 at the same time, then go.
    const anim = Animated.timing(t, { toValue: leaving ? 0 : 1, duration: fadeMs, easing: Easing.inOut(Easing.quad), useNativeDriver: native });
    anim.start(({ finished }) => {
      if (finished && leaving) onGone();
    });
    return () => anim.stop();
    // onGone changes every render; the animation only depends on coming or going.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, t]);
  const slide = side === 'left' ? -CONFIG.ui.homeSlide : CONFIG.ui.homeSlide;
  const art = CARD_ART[card.id] as number | undefined;
  if (!art) return null;
  return (
    <Animated.View
      style={[
        styles.layer,
        side === 'left' ? { left: 0 } : { right: 0 },
        { width, height, opacity: t, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [slide, 0] }) }] },
      ]}
    >
      <Suspense fallback={null}>
        <GodCanvas art={art} width={width} height={height} side={side} card={card} />
      </Suspense>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0 },
});
