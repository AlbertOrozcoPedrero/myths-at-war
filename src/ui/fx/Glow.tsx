import { useEffect } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { CONFIG } from '../../config';
import { COLORS } from '../theme';

const native = Platform.OS !== 'web';

/** One beat for every glow, so they all breathe together. It runs only while some glow is on screen. */
const beat = new Animated.Value(0);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;

export function useBeat() {
  useEffect(() => {
    if (users++ === 0) {
      const half = CONFIG.ui.pulseMs / 2;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(beat, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
          Animated.timing(beat, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        ]),
      );
      loop.start();
    }
    return () => {
      if (--users === 0) {
        loop?.stop();
        loop = null;
      }
    };
  }, []);
  return beat;
}

export type GlowKind = 'pulse' | 'hover' | 'battle';

/**
 * Each glow's look: a thin bright edge, a tight glow and a wide soft halo (layered box shadows, drawn
 * natively on phones and the web), and how low it breathes (1 = steady).
 */
const LOOK: Record<GlowKind, { edge: string; width: number; shadow: string; low: number }> = {
  pulse: {
    edge: COLORS.glow,
    width: 2,
    shadow: '0px 0px 5px 1px rgba(255,255,255,0.9), 0px 0px 16px 5px rgba(255,244,214,0.45)',
    low: CONFIG.ui.pulseLow,
  },
  hover: {
    edge: COLORS.gold,
    width: 3,
    shadow: `0px 0px 6px 2px ${COLORS.gold}f0, 0px 0px 22px 9px ${COLORS.gold}80`,
    low: 1,
  },
  battle: {
    edge: COLORS.battle,
    width: 2,
    shadow: `0px 0px 6px 1px ${COLORS.battle}e6, 0px 0px 20px 7px ${COLORS.battle}70`,
    low: 0.6,
  },
};

/**
 * A glow around the view it's placed in (put it in a wrapper the size of the card): `pulse` (white,
 * breathing: you can use or pick this), `hover` (gold, steady: a held card would land here), `battle`
 * (red, breathing gently: going to battle). It's part of the card, so it follows every move, scale,
 * lean and fade the card makes. A tired card's glow leans with it (`tilt`, `scale`).
 */
export function Glow({ kind, radius = 4, tilt = 0, scale = 1 }: { kind: GlowKind; radius?: number; tilt?: number; scale?: number }) {
  const beat = useBeat();
  const look = LOOK[kind];
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.glow,
        { borderRadius: radius, borderColor: look.edge, borderWidth: look.width, boxShadow: look.shadow },
        { opacity: look.low < 1 ? beat.interpolate({ inputRange: [0, 1], outputRange: [look.low, 1] }) : 1 },
        tilt ? { transform: [{ rotate: `${tilt}deg` }, { scale }] } : null,
      ]}
    />
  );
}

/** The usual "you can use or pick this" pulse. */
export function PulseGlow({ radius = 4 }: { radius?: number }) {
  return <Glow kind="pulse" radius={radius} />;
}

const styles = StyleSheet.create({
  glow: { ...StyleSheet.absoluteFill, margin: -3 },
});
