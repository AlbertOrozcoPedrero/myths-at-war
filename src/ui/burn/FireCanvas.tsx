// Only imported once Skia is ready (see loadSkia): on the web, importing Skia earlier breaks it.
import { Canvas, ColorShader, Fill, ImageShader, Shader, Skia, useImage } from '@shopify/react-native-skia';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type Animated } from 'react-native';
import type { CardDef } from '../../engine';
import { CARD_ART } from '../cardArt';
import { typeColor } from '../cardStyle';
import { CardFace, frameWidth } from '../components/CardFace';
import { MYTHOLOGY_COLORS } from '../theme';
import { burnSeed } from './noise';

/**
 * The fire dissolve, as a shader: every pixel gets a moment to burn from a ragged noise pattern spreading
 * out from a starting point. Ahead of the front the card browns, at the front it glows orange to
 * yellow, behind it it's gone, with a few sparks left glowing.
 */
const SOURCE = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float2 size;
uniform float progress;
uniform float seed;
uniform float border;
uniform float4 frame;
uniform float2 origin;
uniform float4 fire;

float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7)) + seed) * 43758.5453); }
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), u.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x), u.y);
}
float fbm(float2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int k = 0; k < 5; k++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

half4 main(float2 xy) {
  float2 uv = xy / size;
  float2 q = float2(uv.x, uv.y * size.y / size.x);
  // When this pixel burns (0..1): ragged noise, spreading out from the starting point.
  float h = 0.55 * fbm(q * 4.0 + seed) + 0.45 * distance(uv, origin) / 1.25;
  // h runs from about 0.15 to 0.8: spread the front over the whole burn.
  float d = h - mix(0.12, 0.86, progress);
  if (d < 0.0) {
    // Already gone: the edge keeps glowing a moment, and a few sparks linger.
    float a = smoothstep(-0.03, 0.0, d) * 0.85;
    a = max(a, step(0.993, hash(floor(xy / 1.5))) * smoothstep(-0.18, 0.0, d));
    return half4(half3(fire.rgb) * a, a);
  }
  bool edge = xy.x < border || xy.y < border || xy.x > size.x - border || xy.y > size.y - border;
  float3 col = edge ? frame.rgb : float3(image.eval(xy).rgb);
  // Browning ahead of the front, then the glowing edge.
  col = mix(col, col * 0.3 + float3(0.10, 0.04, 0.0), smoothstep(0.12, 0.0, d) * 0.85);
  float g = smoothstep(0.035, 0.0, d);
  col = mix(col, mix(fire.rgb * 0.9, mix(fire.rgb, float3(1.0, 0.97, 0.85), 0.75), smoothstep(0.5, 1.0, g)), g);
  return half4(half3(col), 1.0);
}`)!;

function rgb(hex: string): number[] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

/** The events' fire: orange. A destroyed card burns in its mythology's color instead (`fire`). */
const EVENT_FIRE = '#ff7314';

export default function FireCanvas({ def, width, height, burn, fire = EVENT_FIRE, cover, onReady }: { def: CardDef; width: number; height: number; burn: Animated.Value; fire?: string; cover?: ReactNode; onReady?: () => void }) {
  const art = CARD_ART[def.id] as number | undefined;
  const image = useImage(art);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const id = burn.addListener(({ value }) => setProgress(value));
    return () => burn.removeListener(id);
  }, [burn]);
  const { seed, origin } = burnSeed(def.id);
  const border = frameWidth(width);
  // A card without art burns in its mythology color (like its face without art, minus the initial).
  const ready = !art || !!image;
  useEffect(() => {
    if (ready) onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return (
    <View style={{ width, height }}>
      {/* Hidden until the fire starts and has the picture (it's mounted early so the picture is loaded by then). */}
      <Canvas style={{ width, height, opacity: progress > 0 && ready ? 1 : 0 }}>
        <Fill>
          <Shader source={SOURCE} uniforms={{ size: [width, height], progress, seed, border, frame: rgb(typeColor(def)), origin, fire: rgb(fire) }}>
            {art ? (
              <ImageShader image={image} fit="cover" rect={{ x: border, y: border, width: width - 2 * border, height: height - 2 * border }} />
            ) : (
              <ColorShader color={MYTHOLOGY_COLORS[def.mythology]} />
            )}
          </Shader>
        </Fill>
      </Canvas>
      {/* The normal card on top until the fire starts (and until Skia has the picture), so the card
          looks like every other card and never shows a blank frame while its picture loads. */}
      {(progress === 0 || !ready) && (
        <View style={StyleSheet.absoluteFill}>{cover ?? <CardFace def={def} width={width} />}</View>
      )}
    </View>
  );
}
