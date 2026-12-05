import { useMemo } from 'react';
import { View } from 'react-native';
import type { Mythology } from '../../engine';
import { MYTH_ICONS, iconRuns } from '../mythIcons';

/** A mythology's pixel-art icon (see `mythIcons.ts`), `size` wide, in one color. Nothing for a mythology without one. */
export function MythIcon({ mythology, size, color }: { mythology: Mythology; size: number; color: string }) {
  const grid = MYTH_ICONS[mythology];
  const runs = useMemo(() => (grid ? iconRuns(grid) : []), [grid]);
  if (!grid) return null;
  const px = size / grid[0].length;
  return (
    <View style={{ width: size, height: px * grid.length }} pointerEvents="none">
      {runs.map(([y, x, len], i) => (
        <View key={i} style={{ position: 'absolute', top: y * px, left: x * px, width: len * px + 0.3, height: px + 0.3, backgroundColor: color }} />
      ))}
    </View>
  );
}
