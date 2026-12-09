// Only imported once Skia is ready (see loadSkia): on the web, importing Skia earlier breaks it.
import { BlurMask, Canvas, Circle, Group, Path, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { CONFIG } from '../../config';
import type { Mythology } from '../../engine';
import { MYTH_ICONS } from '../mythIcons';
import { MYTHOLOGY_COLORS } from '../theme';

interface Props {
  width: number;
  height: number;
  /** The scene's height (the backdrop also covers the hand shelf under it): the halves meet at its middle. */
  sceneHeight: number;
  myMyth: Mythology;
  oppMyth: Mythology;
}

/** A steady pseudo-random number in 0..1 for item `i` (the same every frame). */
const hash = (i: number, salt = 0) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const alpha = (hex: string, a: number) =>
  `${hex}${Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0')}`;

/** The outline of a pixel icon: the edges between filled and empty cells, so it keeps its pixel steps. */
function outlineOf(grid: readonly string[]): string {
  const on = (x: number, y: number) => grid[y]?.[x] === 'X';
  let d = '';
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[y].length; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) d += ` M${x} ${y} L${x + 1} ${y}`;
      if (!on(x, y + 1)) d += ` M${x} ${y + 1} L${x + 1} ${y + 1}`;
      if (!on(x - 1, y)) d += ` M${x} ${y} L${x} ${y + 1}`;
      if (!on(x + 1, y)) d += ` M${x + 1} ${y} L${x + 1} ${y + 1}`;
    }
  return d;
}

/**
 * The board's background: each side's mythology icon as an outline in the middle of its half, facing its
 * player (yours upright, the opponent's upside down), with slow fog in each side's mythology color and
 * twinkling stars drifting over it. It only drifts, so it takes one step a second (`backdropStepMs`).
 */
export default function BackdropCanvas({ width: W, height: H, sceneHeight, myMyth, oppMyth }: Props) {
  const u = CONFIG.ui;
  const [t, setT] = useState(0);
  // One step every `backdropStepMs` (the user's call, 2026-12-08: it redrew 24 times a second and drained the
  // battery), with a plain timer, nothing running every frame; stopped while the app is in the background or the
  // game screen is covered.
  const focused = useIsFocused();
  const [awake, setAwake] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAwake(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!focused || !awake) return;
    const start = Date.now() - t * 1000;
    const timer = setInterval(() => setT((Date.now() - start) / 1000), u.backdropStepMs);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, awake, u.backdropStepMs]);

  if (W <= 0 || H <= 0) return null;
  const mid = sceneHeight / 2;
  const iconSize = Math.min(W * u.backdropIconWidth, mid * u.backdropIconHalfHeight);
  const fog = (color: string, y0: number, h: number, salt: number) =>
    Array.from({ length: u.backdropFogPatches }, (_, i) => {
      const r = W * (0.35 + hash(i, salt) * 0.3);
      // Drifts sideways, half one way and half the other, wrapping around.
      const span = W + 2 * r;
      const x = ((((hash(i, salt + 1) * W + t * (6 + hash(i, salt + 2) * 8) * (i % 2 ? 1 : -1)) % span) + span) % span) - r;
      return (
        <Circle key={`${salt}-${i}`} cx={x} cy={y0 + hash(i, salt + 3) * h} r={r} color={alpha(color, u.backdropFogAlpha)}>
          <BlurMask blur={u.backdropFogBlur} style="normal" />
        </Circle>
      );
    });

  return (
    <Canvas style={{ width: W, height: H }}>
      <Icon myth={oppMyth} cx={W / 2} cy={mid * 0.5} size={iconSize} flip />
      <Icon myth={myMyth} cx={W / 2} cy={mid * 1.5} size={iconSize} flip={false} />
      {fog(MYTHOLOGY_COLORS[oppMyth], 0, mid, 1)}
      {fog(MYTHOLOGY_COLORS[myMyth], mid, H - mid, 7)}
      {Array.from({ length: u.backdropStars }, (_, i) => {
        const glint = 0.5 + 0.5 * Math.sin(t * (0.6 + hash(i, 4)) + i);
        return <Circle key={i} cx={hash(i, 5) * W} cy={hash(i, 6) * H} r={0.6 + hash(i, 8)} color={alpha('#fff6e0', 0.08 + glint * 0.3)} />;
      })}
      {/* A soft vignette, darker toward the corners. */}
      <Rect x={0} y={0} width={W} height={H}>
        <RadialGradient c={vec(W / 2, H / 2)} r={Math.max(W, H) * 0.75} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(5,3,10,0.55)']} positions={[0, 0.55, 1]} />
      </Rect>
    </Canvas>
  );
}

/** A mythology's icon as a glowing outline, `size` wide, centered on (cx, cy); `flip` turns it upside down. */
function Icon({ myth, cx, cy, size, flip }: { myth: Mythology; cx: number; cy: number; size: number; flip: boolean }) {
  const u = CONFIG.ui;
  const grid = MYTH_ICONS[myth];
  const d = useMemo(() => (grid ? outlineOf(grid) : ''), [grid]);
  if (!grid) return null;
  const n = grid[0].length;
  const px = size / n;
  const color = MYTHOLOGY_COLORS[myth];
  // Drawn in grid cells, so the line width is given in cells too.
  const line = u.backdropIconLine / px;
  return (
    <Group transform={[{ translateX: cx }, { translateY: cy }, { rotate: flip ? Math.PI : 0 }, { scale: px }, { translateX: -n / 2 }, { translateY: -grid.length / 2 }]}>
      <Path path={d} style="stroke" strokeWidth={line * 3} strokeCap="square" color={alpha(color, u.backdropIconAlpha * 0.27)}>
        <BlurMask blur={0.6} style="normal" />
      </Path>
      <Path path={d} style="stroke" strokeWidth={line} strokeCap="square" color={alpha(color, u.backdropIconAlpha)} />
    </Group>
  );
}
