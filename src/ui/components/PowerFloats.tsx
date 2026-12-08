import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { CONFIG } from '../../config';
import { COLORS } from '../theme';
import { chipFont } from './CardFace';

const native = Platform.OS !== 'web';
let nextId = 0;

interface Props {
  /** The card whose POWER this tracks (another card here starts fresh, with no float). */
  cardId: string | null;
  power: number;
  /** The POWER it had before it mounted, if it was drawn elsewhere (inside a stack). */
  from?: number;
  /** The card's size: floats start at its POWER badge (top right) and rise over the card. */
  width: number;
  height: number;
}

/**
 * Shows each change of a card's POWER as "+2P" (green) or "−1P" (red) floating up from its POWER badge.
 * It watches the number itself, so any effect, move or reset shows without the engine knowing about it.
 */
export function PowerFloats({ cardId, power, from, width, height }: Props) {
  // `from`: the POWER it had before it was drawn here (a card that just left its stack), so that change floats too.
  const [seen, setSeen] = useState({ cardId, power: from ?? power });
  const [floats, setFloats] = useState<{ id: number; delta: number }[]>([]);
  // Compare with the last value seen while rendering (React's way to react to a changed prop).
  if (seen.cardId !== cardId || seen.power !== power) {
    setSeen({ cardId, power });
    if (seen.cardId === cardId) setFloats((f) => [...f, { id: nextId++, delta: power - seen.power }]);
  }
  if (floats.length === 0) return null;
  return (
    <>
      {floats.map((f) => (
        <Float key={f.id} delta={f.delta} width={width} height={height} onDone={() => setFloats((all) => all.filter((x) => x.id !== f.id))} />
      ))}
    </>
  );
}

function Float({ delta, width, height, onDone }: { delta: number; width: number; height: number; onDone: () => void }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(t, { toValue: 1, duration: CONFIG.ui.powerFloatMs, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    anim.start(({ finished }) => finished && onDone());
    return () => anim.stop();
    // onDone changes every render; the animation only needs to start once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);
  const font = Math.round(chipFont(width) * 1.25);
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.float,
        { fontSize: font, color: delta > 0 ? COLORS.powerUp : COLORS.powerDown, right: 0, top: font * 0.3 },
        {
          opacity: t.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -height * CONFIG.ui.powerFloatRise] }) },
            { scale: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.15, 1] }) },
          ],
        },
      ]}
    >
      {delta > 0 ? `+${delta}P` : `−${-delta}P`}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  float: {
    position: 'absolute',
    zIndex: 30,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0,0,0,0.95)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
