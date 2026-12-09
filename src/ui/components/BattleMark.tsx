import { View } from 'react-native';
import { mix } from '../cardStyle';

/**
 * Going to battle (the user's design, 2026-12-08; replaced a red pulse and a lift toward the enemy): big crossed
 * swords over the card's art, filled with the card's mythology color and outlined dark, so they read even on art of
 * the same color. Drawn with views (no font glyph), so they look the same everywhere; still, no animation.
 * Each sword is a dark silhouette with the colored sword over it, so its outline goes around the whole sword
 * (each piece drawing its own border crossed lines inside it); the second lies over the first. Every piece grows by the same amount for the
 * silhouette, so the outline is even all round, the point too (a square turned 45°, not a border triangle).
 */
export function BattleMark({ size, color, line }: { size: number; color: string; line: string }) {
  const s = Math.round(size);
  const e = Math.max(1.5, Math.round(s * 0.05)); // the outline's width
  const fuller = mix(color, '#000000', 0.35); // the groove down the blade
  const light = mix(color, '#ffffff', 0.35); // the guard and pommel catch the light
  const blade = s * 0.11;
  const bladeTop = s * 0.1;
  const bladeH = s * 0.58;
  // One sword standing up in an s×s box (point at the top), every piece grown by `g` (the silhouette pass).
  const sword = (turn: number, g: number, silhouette: boolean) => {
    const fill = (c: string) => (silhouette ? line : c);
    const rect = (top: number, w: number, h: number, c: string, radius = 0) => (
      <View style={{ position: 'absolute', left: s / 2 - w / 2 - g, top: top - g, width: w + g * 2, height: h + g * 2, borderRadius: radius ? radius + g : 0, backgroundColor: fill(c) }} />
    );
    // The point: a square turned 45° whose corners meet the blade's edges, so its tip sits on the blade's center line.
    const d = blade / Math.SQRT2 + g * 2;
    const point = <View style={{ position: 'absolute', left: s / 2 - d / 2, top: bladeTop - d / 2, width: d, height: d, backgroundColor: fill(color), transform: [{ rotate: '45deg' }] }} />;
    return (
      <View style={{ position: 'absolute', left: 0, top: 0, width: s, height: s, transform: [{ rotate: `${turn}deg` }] }}>
        {point}
        {rect(bladeTop, blade, bladeH, color)}
        {!silhouette && rect(bladeTop + blade * 0.3, Math.max(1, blade * 0.28), bladeH - blade * 0.6, fuller)}
        {rect(bladeTop + bladeH, s * 0.36, s * 0.07, light, s * 0.02)}
        {rect(bladeTop + bladeH + s * 0.07, s * 0.07, s * 0.12, color)}
        {rect(bladeTop + bladeH + s * 0.18, s * 0.11, s * 0.11, light, s * 0.055)}
      </View>
    );
  };
  return (
    <View pointerEvents="none" style={{ width: s, height: s }}>
      {/* One sword, then the other over it with its own outline, so the crossing reads as one over the other. */}
      {sword(-45, e, true)}
      {sword(-45, 0, false)}
      {sword(45, e, true)}
      {sword(45, 0, false)}
    </View>
  );
}
