import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../config';
import { ALL_CARDS } from '../data/catalog';
import { CARD_ART } from '../ui/cardArt';
import { CardBack } from '../ui/components/DrawAnimation';
import { BURN_STYLES, EventBurn } from '../ui/components/EventBurn';
import { COLORS } from '../ui/theme';

/**
 * Development only: every event burn style side by side, looping, to compare them
 * (and to record a video). Not reachable from the menus.
 */
export default function BurnLab() {
  const [burn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const u = CONFIG.ui;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(burn, { toValue: 1, duration: u.eventResolveMs * (1 - u.eventGlowShare), easing: Easing.linear, useNativeDriver: false }),
        Animated.delay(700),
        Animated.timing(burn, { toValue: 0, duration: 0, useNativeDriver: false }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [burn]);
  if (!__DEV__) return null;
  const event = ALL_CARDS.find((d) => d.kind === 'event' && CARD_ART[d.id])!;
  const width = 150;
  const height = width * CONFIG.ui.cardAspect;
  return (
    <View style={styles.root}>
      {BURN_STYLES.map((s, i) => (
        <View key={s} style={styles.cell}>
          <Text style={styles.label}>
            {String.fromCharCode(65 + i)} · {s}
          </Text>
          <EventBurn style={s} burn={burn} def={event} width={width} height={height} under={<CardBack width={width} />} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 24, padding: 16 },
  cell: { alignItems: 'center', gap: 8 },
  label: { color: COLORS.gold, fontWeight: 'bold', fontSize: 14, letterSpacing: 1 },
});
