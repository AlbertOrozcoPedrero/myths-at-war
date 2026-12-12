// Only imported once Skia is ready (see loadSkia): on the web, importing Skia earlier breaks it.
import { BlurMask, Canvas, Circle, Group, Line, Rect, rect, vec } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import { clips, emitters, onFxChange, takeBursts } from './registry';
import { measureAll, windowBox, type Box } from './measure';

/** A spark or an ember: flies, slows down, fades. Positions in canvas px. */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  /** Embers float softly; sparks streak. */
  streak: boolean;
  /** Warm color from white-hot (0) to deep orange (1). */
  heat: number;
  clip: string | null;
  /** A set color instead of the fire colors (meditation's mythology color). */
  color?: string;
  /** Debris of a shattered battle total: a glowing orb, or a spinning shard of the badge (angle, spin per second). */
  debris?: 'orb' | 'shard';
  rot?: number;
  spin?: number;
}

/** A point of light circling a card's POWER badge and spiralling into it, leaving a trail (meditation). */
interface Spinner {
  /** The badge, the circle's starting radius and the angle it starts at. */
  cx: number;
  cy: number;
  r: number;
  from: number;
  color: string;
  age: number;
}

/** A soft pop of light at a point (the POWER badge taking in the meditation). */
interface Pop {
  x: number;
  y: number;
  color: string;
  age: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const fire = (heat: number) => {
  // White-hot to gold to ember orange.
  const h = Math.min(1, Math.max(0, heat));
  const g = Math.round(255 - h * 150);
  const b = Math.round(230 - h * 220);
  return `rgb(255,${g},${Math.max(10, b)})`;
};

/**
 * The board's moving effects, on one canvas over the cards: ember trails behind cards flying off the
 * oracles, the meditation swirl, and the battle clash (sparks flying out along the line). It runs only
 * while something is moving.
 */
export default function FxCanvas() {
  const root = useRef<HostInstance>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const world = useRef({ particles: [] as Particle[], spinners: [] as Spinner[], pops: [] as Pop[], clipBoxes: new Map<string, Box>() });
  // What the last frame looked like (a copy: the simulation keeps moving in `world`).
  const [shown, setShown] = useState<{ particles: Particle[]; spinners: Spinner[]; pops: Pop[]; clipBoxes: Map<string, Box> }>({ particles: [], spinners: [], pops: [], clipBoxes: new Map() });

  useEffect(() => {
    const u = CONFIG.ui;
    let raf: number | null = null;
    let stopped = false;
    let last = 0;
    const w = world.current;

    const tick = (now: number) => {
      raf = null;
      const origin = root.current;
      if (stopped || !origin) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const sources = [...emitters.entries()];
      const clipKeys = [...new Set([...sources.map(([, e]) => e.clip), ...w.particles.map((p) => p.clip)].filter((c): c is string => !!c))];
      const clipViews = clipKeys.flatMap((c) => (clips.get(c) ? [[`c${c}`, clips.get(c)!] as const] : []));
      Promise.all([measureAll(origin, clipViews), windowBox(origin)]).then(([boxes, me]) => {
        if (stopped) return;
        w.clipBoxes = new Map(clipKeys.flatMap((c) => (boxes.get(`c${c}`) ? [[c, boxes.get(`c${c}`)!] as const] : [])));

        // New bursts (asked for in screen px).
        for (const b of takeBursts()) {
          const x = b.x - (me?.x ?? 0);
          const y = b.y - (me?.y ?? 0);
          if (b.kind === 'meditate') {
            startMeditate(w, x, y, b.width, b.height, b.color, b.scale, b.tilt);
            continue;
          }
          if (b.kind === 'shatter') {
            shatter(w.particles, x, y, b);
            continue;
          }
          for (let i = 0; i < u.clashSparks; i++) {
            // Most sparks fly out along the line, some every way.
            const along = Math.random() < 0.7;
            const a = along ? (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.45, 0.45) : rand(0, 2 * Math.PI);
            const speed = rand(220, 640);
            w.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: rand(0.45, 0.9), size: rand(1.4, 2.6), streak: true, heat: rand(0, 0.35), clip: null });
          }
        }

        // Embers shed from the trailing edge of each flying card.
        for (const [, e] of sources) {
          const at = e.where();
          if (!at || at.width <= 0 || !me) continue;
          const box = { ...at, x: at.x - me.x, y: at.y - me.y };
          const edge = e.dir < 0 ? box.y + box.height : box.y;
          for (let i = 0; i < u.emberRate; i++)
            w.particles.push({
              x: box.x + rand(0.1, 0.9) * box.width,
              y: edge + rand(-0.15, 0.05) * box.height * -e.dir,
              vx: rand(-25, 25),
              vy: rand(-30, 10),
              age: 0,
              life: rand(0.35, 0.7),
              size: rand(1.2, 2.8),
              streak: false,
              heat: rand(0.2, 0.8),
              clip: e.clip,
            });
        }

        // The swirls leave a trail as they spiral in.
        for (const s of w.spinners) {
          s.age += dt;
          const k = Math.min(1, (s.age * 1000) / CONFIG.ui.meditateSwirlMs);
          const at = swirlAt(s, k);
          for (let i = 0; i < 3; i++) w.particles.push({ x: at.x + rand(-2, 2), y: at.y + rand(-2, 2), vx: rand(-8, 8), vy: rand(-8, 8), age: 0, life: rand(0.35, 0.6), size: rand(1.6, 2.6), streak: false, heat: 0, clip: null, color: s.color });
          if (k >= 1) w.pops.push({ x: s.cx, y: s.cy, color: s.color, age: 0 });
        }
        w.spinners = w.spinners.filter((s) => s.age < CONFIG.ui.meditateSwirlMs / 1000);
        for (const q of w.pops) q.age += dt;
        w.pops = w.pops.filter((q) => q.age < CONFIG.ui.meditatePulseMs / 1000);

        // Move everything on.
        for (const p of w.particles) {
          p.age += dt;
          const drag = p.streak ? 3.2 : p.debris === 'shard' ? 1.9 : p.debris === 'orb' ? 1.5 : 1.2;
          if (p.spin) p.rot = (p.rot ?? 0) + p.spin * dt;
          p.vx -= p.vx * drag * dt;
          p.vy -= p.vy * drag * dt;
          if (!p.streak && !p.debris) p.vy -= 18 * dt; // embers float up a little
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
        w.particles = w.particles.filter((p) => p.age < p.life);

        setShown({ particles: w.particles.map((p) => ({ ...p })), spinners: w.spinners.map((s) => ({ ...s })), pops: w.pops.map((q) => ({ ...q })), clipBoxes: w.clipBoxes });
        const busy = w.particles.length + w.spinners.length + w.pops.length + emitters.size > 0;
        if (busy) raf = requestAnimationFrame(tick);
        else last = 0;
      });
    };
    const wake = () => {
      if (raf === null) raf = requestAnimationFrame(tick);
    };
    const off = onFxChange(wake);
    return () => {
      stopped = true;
      off();
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, []);

  const { particles, pops, clipBoxes } = shown;
  const { w: W, h: H } = size;
  const clipOf = (c: string | null) => {
    const b = c ? clipBoxes.get(c) : undefined;
    return b ? rect(b.x, b.y, b.width, b.height) : undefined;
  };
  return (
    <View ref={root} pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {W > 0 && (
        <Canvas style={{ width: W, height: H }}>
          {/* Meditation: a pulse at the POWER badge as the swirl reaches it. */}
          {pops.map((q, i) => {
            const t = q.age / (CONFIG.ui.meditatePulseMs / 1000);
            return (
              <Circle key={`p${i}`} cx={q.x} cy={q.y} r={6 + t * 22} color={q.color} opacity={(1 - t) * 0.8}>
                <BlurMask blur={4 + t * 6} style="normal" />
              </Circle>
            );
          })}
          {/* Sparks and embers. */}
          {groupByClip(particles).map(([clip, list]) => (
            <Group key={clip ?? 'all'} clip={clipOf(clip)}>
              {list.map((p, i) => {
                const t = p.age / p.life;
                const color = p.color ?? fire(p.heat + t * 0.6);
                const alpha = 1 - t * t;
                if (p.debris === 'shard')
                  return (
                    <Group key={i} transform={[{ translateX: p.x }, { translateY: p.y }, { rotate: p.rot ?? 0 }]} opacity={alpha}>
                      <Rect x={-p.size} y={-p.size * 0.45} width={p.size * 2} height={p.size * 0.9} color={color} />
                      <Rect x={-p.size} y={-p.size * 0.45} width={p.size * 2} height={p.size * 0.25} color="#eef2f8" />
                    </Group>
                  );
                if (p.debris === 'orb')
                  return (
                    <Group key={i} opacity={alpha}>
                      <Circle cx={p.x} cy={p.y} r={p.size * 2.2} color={color} opacity={0.6}>
                        <BlurMask blur={p.size} style="normal" />
                      </Circle>
                      <Circle cx={p.x} cy={p.y} r={p.size * (1 - t * 0.4)} color={color} />
                      <Circle cx={p.x - p.size * 0.25} cy={p.y - p.size * 0.25} r={p.size * 0.4} color="#ffffff" opacity={0.7} />
                    </Group>
                  );
                return p.streak ? (
                  <Line key={i} p1={vec(p.x - p.vx * 0.035, p.y - p.vy * 0.035)} p2={vec(p.x, p.y)} color={color} opacity={alpha} strokeWidth={p.size} strokeCap="round">
                    <BlurMask blur={1.2} style="solid" />
                  </Line>
                ) : (
                  <Circle key={i} cx={p.x} cy={p.y} r={p.size * (1 - t * 0.5)} color={color} opacity={alpha}>
                    <BlurMask blur={2} style="solid" />
                  </Circle>
                );
              })}
            </Group>
          ))}
        </Canvas>
      )}
    </View>
  );
}

/**
 * A battle total blown apart: orbs in its mythology color and shards of its badge burst from its rim, most of
 * them thrown the way the hit pushes it, spreading wide like debris from colliding planets.
 */
function shatter(out: Particle[], x: number, y: number, b: { radius: number; orbColor: string; shardColor: string; toward: -1 | 1; power: number }) {
  const u = CONFIG.ui;
  const push = b.toward * Math.PI / 2; // straight down (1) or up (-1)
  const fling = (spread: number) => {
    const a = push + rand(-spread, spread);
    const from = rand(0, 2 * Math.PI);
    return { a, sx: x + Math.cos(from) * b.radius * rand(0.2, 0.9), sy: y + Math.sin(from) * b.radius * rand(0.2, 0.9) };
  };
  for (let i = 0; i < Math.round(u.shatterOrbs * b.power); i++) {
    // Half thrown forward in a wide fan, half every way.
    const { a, sx, sy } = fling(i % 2 ? 1.1 : Math.PI);
    const speed = rand(160, 620) * (0.6 + 0.4 * b.power);
    out.push({ x: sx, y: sy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: rand(0.9, 1.6), size: rand(3.5, 9) * (0.7 + 0.3 * b.power), streak: false, heat: 0, clip: null, color: lighten(b.orbColor, rand(0.25, 0.7)), debris: 'orb' });
  }
  for (let i = 0; i < Math.round(u.shatterShards * b.power); i++) {
    const { a, sx, sy } = fling(1.4);
    const speed = rand(180, 560);
    out.push({ x: sx, y: sy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: rand(0.7, 1.3), size: rand(5, 11), streak: false, heat: 0, clip: null, color: b.shardColor, debris: 'shard', rot: rand(0, 2 * Math.PI), spin: rand(-14, 14) });
  }
}

/** Where a swirl is at `k` (0..1): a little more than a turn around the badge, closing in onto it. */
function swirlAt(s: Spinner, k: number) {
  const a = s.from + k * 1.25 * 2 * Math.PI;
  const r = s.r * (1 - k) * (1 - k * 0.3);
  return { x: s.cx + Math.cos(a) * r, y: s.cy + Math.sin(a) * r };
}

/**
 * A character meditating, its card in the box (x, y, w, h): a point of light in its mythology color swirls
 * into its POWER (the fire orb, or the badge) and it pulses once. The card tires as it meditates, so its face is `scale`
 * of the box and leans `tilt` degrees; the badge is found on that.
 */
function startMeditate(w: { spinners: Spinner[] }, bx: number, by: number, bw: number, bh: number, myth: string, scale: number, tilt: number) {
  // Lightened toward white, so it shows over its own half's fog (tinted the same color).
  const color = lighten(myth, 0.45);
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const cw = bw * scale;
  const ch = bh * scale;
  const a = (tilt * Math.PI) / 180;
  // Where POWER is: the fire orb in the middle of the face (`powerOrbY` down it), or the top-right badge.
  const dx = CONFIG.ui.powerOrb ? 0 : cw * 0.36;
  const dy = CONFIG.ui.powerOrb ? ch * (CONFIG.ui.powerOrbY - 0.5) : -ch * 0.4;
  w.spinners.push({ cx: cx + dx * Math.cos(a) - dy * Math.sin(a), cy: cy + dx * Math.sin(a) + dy * Math.cos(a), r: cw * CONFIG.ui.meditateSwirlRadius, from: Math.PI * 0.75, color, age: 0 });
}

/** A `#rrggbb` color mixed toward white by `k` (0..1). */
function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * k);
  return `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

function groupByClip(particles: Particle[]): [string | null, Particle[]][] {
  const out = new Map<string | null, Particle[]>();
  for (const p of particles) {
    const list = out.get(p.clip) ?? [];
    list.push(p);
    out.set(p.clip, list);
  }
  return [...out];
}
