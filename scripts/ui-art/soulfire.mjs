// Draws the soul fire around a character's POWER orb (the user's idea, 2026-12-11): a looping flame rendered once
// with a Skia shader, saved as two picture strips of frames, both white so the game can tint them:
//   assets/ui/soulfire.png      the flame, tinted with the pantheon's color (`tintColor`);
//   assets/ui/soulfire-core.png its white-hot heart, drawn untinted over it.
// The game steps through the frames on one shared clock (`PowerOrb`), so the fire costs no shader at play time.
// Run: node scripts/ui-art/soulfire.mjs [preview.png]. Uses the Skia engine the app already has (canvaskit-wasm).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const CanvasKitInit = require('canvaskit-wasm');

export const FRAMES = 12; // keep in step with CONFIG.ui.soulFireFrames
const FW = 160; // one frame, drawn big and shown small
const FH = 200;

const SKSL = `
uniform float2 res;
uniform float t;      // 0..1 through the loop
uniform float layer;  // 0: the flame, 1: its white-hot heart

float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1, 0)), u.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), u.x), u.y);
}
float fbm(float2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int k = 0; k < 5; k++) { v += a * noise(p); p = p * 2.03 + float2(1.7, 9.2); a *= 0.5; }
  return v;
}
// Noise rising through the flame; two copies a loop apart, crossfaded, so the last frame runs into the first.
float rising(float2 q, float tt) { return fbm(float2(q.x * 3.6, q.y * 3.0 - tt * 3.0)); }
float looped(float2 q) { return mix(rising(q, t), rising(q, t - 1.0), t); }

half4 main(float2 px) {
  float2 p = px / res;
  float x = (p.x - 0.5) * 2.0;   // -1..1 across
  float y = 1.0 - p.y;           // 0 at the bottom, 1 at the top
  float n = looped(float2(x, y));
  // A teardrop around the orb (centered low in the frame): round below, drawn out upward, swaying more
  // higher up; then torn into tongues by the rising noise.
  float2 c = float2(x + (n - 0.48) * 0.8 * y, y - 0.32);
  float ry = c.y > 0.0 ? c.y * 1.05 : c.y * 1.6;
  float base = 1.0 - length(float2(c.x * 0.8, ry)) / 0.5;
  // Everything fades out before the frame's edges, so nothing is cut square.
  float edges = smoothstep(1.0, 0.7, abs(x)) * smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.8, y);
  float heat = (base + (n - 0.55) * 0.9 * smoothstep(0.15, 0.85, y)) * edges;
  heat = clamp(heat * 1.7, 0.0, 1.0);
  // A ghostly glow just outside the flame (a soul's fire, not a campfire's).
  float aura = smoothstep(-0.2, 0.05, base + (n - 0.5) * 0.4) * 0.12 * edges;
  float a = layer < 0.5 ? max(smoothstep(0.1, 0.3, heat), aura) : smoothstep(0.62, 0.8, heat) * 0.8;
  return half4(a, a, a, a);
}`;

const CK = await CanvasKitInit();
const effect = CK.RuntimeEffect.Make(SKSL);
if (!effect) throw new Error('shader did not compile');

function strip(layer) {
  const surface = CK.MakeSurface(FW * FRAMES, FH);
  const canvas = surface.getCanvas();
  canvas.clear(CK.TRANSPARENT);
  for (let i = 0; i < FRAMES; i++) {
    const shader = effect.makeShader([FW, FH, i / FRAMES, layer]);
    const paint = new CK.Paint();
    paint.setShader(shader);
    canvas.save();
    canvas.translate(i * FW, 0);
    canvas.drawRect(CK.XYWHRect(0, 0, FW, FH), paint);
    canvas.restore();
    paint.delete();
    shader.delete();
  }
  const image = surface.makeImageSnapshot();
  const bytes = image.encodeToBytes();
  image.delete();
  surface.delete();
  return bytes;
}

const flame = strip(0);
const core = strip(1);
writeFileSync(new URL('../../assets/ui/soulfire.png', import.meta.url), flame);
writeFileSync(new URL('../../assets/ui/soulfire-core.png', import.meta.url), core);
console.log(`soulfire.png and soulfire-core.png: ${FRAMES} frames of ${FW}×${FH}`);

// A look at it: the frames tinted in a few pantheon colors, on the board's dark background.
const preview = process.argv[2];
if (preview) {
  const colors = ['#4f7fb8', '#c8485a', '#e2e0d5', '#d4a73c'];
  const surface = CK.MakeSurface(FW * FRAMES, FH * colors.length);
  const canvas = surface.getCanvas();
  canvas.clear(CK.parseColorString('#1a1624'));
  const fl = CK.MakeImageFromEncoded(flame);
  const co = CK.MakeImageFromEncoded(core);
  colors.forEach((c, row) => {
    const tint = new CK.Paint();
    tint.setColorFilter(CK.ColorFilter.MakeBlend(CK.parseColorString(c), CK.BlendMode.SrcIn));
    canvas.drawImage(fl, 0, row * FH, tint);
    canvas.drawImage(co, 0, row * FH, null);
    tint.delete();
  });
  const img = surface.makeImageSnapshot();
  writeFileSync(preview, img.encodeToBytes());
  console.log(`preview: ${preview}`);
}
