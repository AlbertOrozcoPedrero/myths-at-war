import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from 'react';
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
 * The top of the main screen: a god on each side, blended into each other in the middle. Each side shows
 * its own list (`show`) in random order: the first change after `stayMs` plus the side's delay, then
 * every `stayMs`. Two gods of the same mythology never face each other (see nextGod). Changing
 * `restart` starts both sides over.
 */
export function HomeStage({ width, height, show, hold, restart = 0 }: { width: number; height: number; show: HomeShow; hold?: HomeHold; restart?: number }) {
  // The god showing on each side, so each side can stay clear of the other's mythology.
  const showing = useRef<Record<Side, string | undefined>>({ left: undefined, right: undefined });
  const props = { width, height, show, restart, showing };
  return (
    <View style={{ width, height }} pointerEvents="none">
      {/* The right god first, so the left one's fading edge lies over it. */}
      <SideShow side="right" hold={hold?.right} {...props} />
      <SideShow side="left" hold={hold?.left} {...props} />
    </View>
  );
}

let nextKey = 0;

function SideShow({ side, width, height, show, hold, restart, showing }: {
  side: Side;
  width: number;
  height: number;
  show: HomeShow;
  hold?: number;
  restart: number;
  showing: RefObject<Record<Side, string | undefined>>;
}) {
  const cards = show[side];
  const count = cards.length;
  const other: Side = side === 'left' ? 'right' : 'left';
  // The god showing (its place in the list, -1 before the first) and the ones fading under it; keys are
  // unique per appearance.
  const [state, setState] = useState(() => ({ at: hold ?? -1, key: nextKey++, leaving: [] as { card: HomeCard; key: number }[] }));
  const at = useRef(hold ?? -1);
  const showAt = (next: number) => {
    at.current = next;
    showing.current[side] = cards[next]?.id;
    setState((s) => {
      if (s.at === next) return s;
      const old = cards[Math.min(s.at, count - 1)];
      return { at: next, key: nextKey++, leaving: old ? [...s.leaving, { card: old, key: s.key }] : s.leaving };
    });
  };

  // Held: show that god.
  useEffect(() => {
    if (hold !== undefined) showAt(hold);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hold]);

  // Playing: a random god now, then another on the side's own clock. The pick happens right as the side
  // changes, so even when both sides change together the second one sees the first one's new god.
  const ids = cards.map((c) => c.id).join();
  useEffect(() => {
    if (hold !== undefined) return;
    const seen = new Set<number>();
    const change = () => {
      const next = nextGod(cards, at.current, showing.current[other], seen);
      if (next >= 0) showAt(next);
    };
    change();
    let timer = setTimeout(function tick() {
      change();
      timer = setTimeout(tick, show.stayMs);
    }, show.stayMs + show.delayMs[side]);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hold, restart, ids, show.stayMs, show.delayMs[side]]);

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
