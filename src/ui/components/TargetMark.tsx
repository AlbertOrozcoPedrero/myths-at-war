import { View } from 'react-native';
import { CONFIG } from '../../config';

/**
 * The mark of a card you may pick as a target (the user's design, 2026-12-11: not the gold gem, which means
 * "has an ability to use"): a small crosshair, a ring with four ticks and a dot, in the middle of the card's
 * bottom edge, half below it, so it never meets the gem (top middle) or a corner number and hides little art.
 * `width` and `height` are the card's.
 */
export function TargetMark({ width, height }: { width: number; height: number }) {
  const u = CONFIG.ui;
  const size = Math.max(u.targetMarkMin, Math.round(width * u.targetMarkShare));
  const line = Math.max(1.5, size * 0.11);
  const ring = size * 0.62;
  const tick = (size - ring) / 2 + line; // reaches a little inside the ring
  const top = height - size * (1 - u.targetMarkOver);
  const color = u.targetMarkColor;
  const edge = '#1a0606';
  // Each tick is a short bar with a dark outline, so it reads on any art.
  const bar = (style: object) => (
    <View style={[{ position: 'absolute', backgroundColor: color, borderColor: edge, borderWidth: 0.75, borderRadius: line / 2 }, style]} />
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', zIndex: 40, top, left: width / 2 - size / 2, width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: (size - ring) / 2,
          top: (size - ring) / 2,
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderWidth: line,
          borderColor: color,
          backgroundColor: 'rgba(0,0,0,0.35)',
          boxShadow: `0px 0px 0px 0.75px ${edge}, inset 0px 0px 0px 0.75px ${edge}`,
        }}
      />
      {bar({ left: size / 2 - line / 2, top: 0, width: line, height: tick })}
      {bar({ left: size / 2 - line / 2, bottom: 0, width: line, height: tick })}
      {bar({ top: size / 2 - line / 2, left: 0, height: line, width: tick })}
      {bar({ top: size / 2 - line / 2, right: 0, height: line, width: tick })}
      <View
        style={{
          position: 'absolute',
          left: size / 2 - line,
          top: size / 2 - line,
          width: line * 2,
          height: line * 2,
          borderRadius: line,
          backgroundColor: color,
          borderWidth: 0.75,
          borderColor: edge,
        }}
      />
    </View>
  );
}
