import type { ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import type { CardDef } from '../../engine';
import { COLORS } from '../theme';
import { CardFace } from './CardFace';

/** The ways a resolved event can burn away (CONFIG.ui.eventBurnStyle). */
export type BurnStyle = 'holes' | 'edge' | 'embers' | 'pixels';
export const BURN_STYLES: BurnStyle[] = ['holes', 'edge', 'embers', 'pixels'];

interface Props {
  style: BurnStyle;
  /** 0 = whole card, 1 = burnt away. JS-driven (it animates sizes). */
  burn: Animated.Value;
  def: CardDef;
  width: number;
  height: number;
  /** What the card uncovers as it burns (the oracle's next card back, or nothing). */
  under: ReactNode;
}

/** A pseudo-random number in [0, 1) from a card id and an index, so a card always burns the same way. */
function rand(id: string, i: number) {
  let h = 2166136261 ^ i;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** A resolved event burning away like paper, in one of several styles. */
export function EventBurn({ style, burn, def, width, height, under }: Props) {
  const scorch = <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.scorch, opacity: burn.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }) }]} />;
  const rim = width * 0.07;
  const reach = Math.hypot(width, height);

  if (style === 'holes' || style === 'embers') {
    // Holes: three large holes that spread and merge. Embers: many small ones popping up all over.
    const count = style === 'holes' ? 3 : 8;
    const holes = Array.from({ length: count }, (_, i) => {
      const from = style === 'holes' ? [0, 0.25, 0.12][i] : rand(def.id, i) * 0.55;
      return {
        x: 0.15 + rand(def.id, i + 20) * 0.7,
        y: 0.12 + rand(def.id, i + 40) * 0.76,
        from,
        to: Math.min(1, from + (style === 'holes' ? 0.75 : 0.5)),
        size: style === 'holes' ? [0.8, 0.5, 0.4][i] : 0.25 + rand(def.id, i + 60) * 0.25,
      };
    });
    return (
      <View style={[styles.clip, { width, height }]}>
        <CardFace def={def} width={width} />
        {scorch}
        {holes.map((h, i) => (
          <BurnHole key={i} burn={burn} cx={width * h.x} cy={height * h.y} from={h.from} to={h.to} maxR={reach * h.size} width={width} height={height} rim={style === 'holes' ? rim : rim * 0.6}>
            {under}
          </BurnHole>
        ))}
      </View>
    );
  }

  if (style === 'edge') {
    // Burns up from the bottom: a ragged glowing line climbs the card, leaving a charred band behind it.
    const left = burn.interpolate({ inputRange: [0, 1], outputRange: [height, -height * 0.12] }); // height still standing
    const bumps = 7;
    return (
      <View style={[styles.clip, { width, height }]}>
        <View style={StyleSheet.absoluteFill}>{under}</View>
        <Animated.View style={[styles.clip, { position: 'absolute', left: 0, top: 0, width, height: Animated.add(left, 0) }]}>
          <CardFace def={def} width={width} />
          {scorch}
        </Animated.View>
        {/* The burning edge: a charred band and glowing lumps, so it isn't a straight line. */}
        {Array.from({ length: bumps }, (_, i) => {
          const d = width / (bumps - 1);
          const size = d * (1.1 + rand(def.id, i) * 0.9);
          const lag = (rand(def.id, i + 10) - 0.5) * height * 0.12;
          return (
            <Animated.View
              key={i}
              style={[
                styles.lump,
                { width: size, height: size, borderRadius: size / 2, left: i * d - size / 2, top: Animated.add(left, lag - size / 2) },
              ]}
            />
          );
        })}
      </View>
    );
  }

  // Pixels: the card crumbles into glowing squares that fall away, in a wave from one corner (fits the pixel art).
  const cols = 6;
  const rows = Math.round(cols * (height / width));
  const tw = width / cols;
  const th = height / rows;
  const corner = rand(def.id, 99) > 0.5;
  return (
    <View style={[styles.clip, { width, height }]}>
      <View style={StyleSheet.absoluteFill}>{under}</View>
      {Array.from({ length: rows * cols }, (_, k) => {
        const c = k % cols;
        const r = Math.floor(k / cols);
        // When this square goes: a wave from the bottom corner, with some randomness.
        const along = ((corner ? c : cols - 1 - c) / cols + (rows - 1 - r) / rows) / 2;
        const at = Math.min(0.8, along * 0.7 + rand(def.id, k) * 0.2);
        const glow = burn.interpolate({ inputRange: [0, at, at + 0.08, at + 0.16, 1], outputRange: [0, 0, 1, 0.6, 0.6] });
        const gone = burn.interpolate({ inputRange: [0, at + 0.08, at + 0.2, 1], outputRange: [1, 1, 0, 0] });
        const fall = burn.interpolate({ inputRange: [0, at + 0.08, at + 0.2, 1], outputRange: [0, 0, th * 0.8, th * 0.8] });
        return (
          <Animated.View key={k} style={[styles.clip, { position: 'absolute', left: c * tw, top: r * th, width: tw + 0.5, height: th + 0.5, opacity: gone, transform: [{ translateY: fall }] }]}>
            <View style={{ position: 'absolute', left: -c * tw, top: -r * th }}>
              <CardFace def={def} width={width} />
            </View>
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.scorch, opacity: burn.interpolate({ inputRange: [0, at, 1], outputRange: [0, 0.35, 0.35] }) }]} />
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.ember, opacity: glow }]} />
          </Animated.View>
        );
      })}
    </View>
  );
}

/** One growing burn hole: a charred rim, the hole (showing what's under the card, lined up with it) and a glowing ember edge. */
function BurnHole({ burn, cx, cy, from, to, maxR, width, height, rim, children }: { burn: Animated.Value; cx: number; cy: number; from: number; to: number; maxR: number; width: number; height: number; rim: number; children: ReactNode }) {
  const r = burn.interpolate({ inputRange: [0, from, to, 1], outputRange: [0, 0, maxR, maxR] });
  const circle = (extra: number) => ({
    left: Animated.subtract(cx - extra, r),
    top: Animated.subtract(cy - extra, r),
    width: Animated.multiply(Animated.add(r, extra), 2),
    height: Animated.multiply(Animated.add(r, extra), 2),
    borderRadius: Animated.add(r, extra),
  });
  const shown = burn.interpolate({ inputRange: [0, from, Math.min(1, from + 0.02), 1], outputRange: [0, 0, 1, 1] });
  const ember = burn.interpolate({ inputRange: [0, from, Math.min(1, from + 0.04), 0.85, 1], outputRange: [0, 0, 1, 1, 0] });
  return (
    <>
      <Animated.View style={[styles.char, circle(rim), { opacity: Animated.multiply(Animated.multiply(shown, ember.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })), 0.85) }]} />
      <Animated.View style={[styles.hole, circle(0), { opacity: shown }]}>
        <Animated.View style={{ position: 'absolute', width, height, left: Animated.subtract(r, cx), top: Animated.subtract(r, cy) }}>{children}</Animated.View>
      </Animated.View>
      <Animated.View style={[styles.ember, circle(1.5), { opacity: ember }]} />
    </>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  char: { position: 'absolute', backgroundColor: '#1c0e06', boxShadow: '0px 0px 6px 3px rgba(40,18,6,0.85)' },
  hole: { position: 'absolute', overflow: 'hidden', backgroundColor: COLORS.bg },
  ember: { position: 'absolute', borderWidth: 2, borderColor: COLORS.ember, boxShadow: '0px 0px 8px 3px rgba(255,130,30,0.9)' },
  lump: { position: 'absolute', backgroundColor: '#2a1206', borderWidth: 2, borderColor: COLORS.ember, boxShadow: '0px 0px 10px 4px rgba(255,130,30,0.85)' },
});
