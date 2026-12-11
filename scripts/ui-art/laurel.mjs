// Draws the first player's laurel wreath (assets/ui/laurel.png): two gold branches of pointed leaves curving up
// from the bottom, crossing under it, open at the top; a thick black outline around everything (the user,
// 2026-12-11). Run: node scripts/ui-art/laurel.mjs. Uses the Skia engine the app already has (canvaskit-wasm).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const CanvasKitInit = require('canvaskit-wasm');

const S = 512; // drawn big, shown small (about 1.75 × the reserve badge)
const C = S / 2;
const R = 150; // the stems' circle
const OUTLINE = 26; // black border width, at this size
const GOLD = '#f2d16b';
const SHADE = '#c4962c';
const STEM = '#d9ad45';

const CK = await CanvasKitInit();
const surface = CK.MakeSurface(S, S);
const canvas = surface.getCanvas();
canvas.clear(CK.TRANSPARENT);

const paint = (color, style = CK.PaintStyle.Fill, width = 0) => {
  const p = new CK.Paint();
  p.setAntiAlias(true);
  p.setColor(CK.parseColorString(color));
  p.setStyle(style);
  p.setStrokeWidth(width);
  p.setStrokeCap(CK.StrokeCap.Round);
  p.setStrokeJoin(CK.StrokeJoin.Round);
  return p;
};
const rad = (d) => (d * Math.PI) / 180;
const at = (a, r = R) => [C + r * Math.cos(rad(a)), C + r * Math.sin(rad(a))];
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];
const unit = (v) => {
  const l = Math.hypot(v[0], v[1]);
  return [v[0] / l, v[1] / l];
};

/** One branch: its stem arc from `a0` to `a1` (degrees on screen), leaves along it. */
function branch(a0, a1) {
  const sweep = a1 - a0;
  const stem = new CK.PathBuilder();
  stem.addArc(CK.LTRBRect(C - R, C - R, C + R, C + R), a0, sweep);
  const leaves = [];
  const dirSign = Math.sign(sweep);
  const leaf = (a, len, side) => {
    const base = at(a);
    const tangent = [-Math.sin(rad(a)) * dirSign, Math.cos(rad(a)) * dirSign]; // toward the branch's tip
    const out = [Math.cos(rad(a)), Math.sin(rad(a))];
    const tilt = rad(38);
    const dir = unit(add([tangent[0] * Math.cos(tilt), tangent[1] * Math.cos(tilt)], out, Math.sin(tilt) * side));
    const perp = [-dir[1], dir[0]];
    const w = len * 0.34;
    const tip = add(base, dir, len);
    const half = (s) => {
      const p = new CK.PathBuilder();
      p.moveTo(...base);
      p.cubicTo(...add(add(base, dir, len * 0.28), perp, w * s), ...add(add(base, dir, len * 0.72), perp, w * 0.75 * s), ...tip);
      p.close();
      return p;
    };
    const whole = new CK.PathBuilder();
    whole.moveTo(...base);
    whole.cubicTo(...add(add(base, dir, len * 0.28), perp, w), ...add(add(base, dir, len * 0.72), perp, w * 0.75), ...tip);
    whole.cubicTo(...add(add(base, dir, len * 0.72), perp, -w * 0.75), ...add(add(base, dir, len * 0.28), perp, -w), ...base);
    whole.close();
    leaves.push({ whole, shade: half(side * dirSign > 0 ? -1 : 1) });
  };
  // Pairs of leaves from the bottom up, getting smaller; one leaf at the very tip.
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = 0.16 + (i / n) * 0.8;
    const a = a0 + sweep * t;
    const len = 100 - i * 7;
    leaf(a, len, 1);
    leaf(a + sweep * 0.05, len * 0.9, -1);
  }
  const end = at(a1);
  const tipDir = [-Math.sin(rad(a1)) * dirSign, Math.cos(rad(a1)) * dirSign];
  const tipLeaf = (() => {
    const len = 62;
    const perp = [-tipDir[1], tipDir[0]];
    const tip = add(end, tipDir, len);
    const p = new CK.PathBuilder();
    p.moveTo(...end);
    p.cubicTo(...add(add(end, tipDir, len * 0.3), perp, len * 0.32), ...add(add(end, tipDir, len * 0.75), perp, len * 0.22), ...tip);
    p.cubicTo(...add(add(end, tipDir, len * 0.75), perp, -len * 0.22), ...add(add(end, tipDir, len * 0.3), perp, -len * 0.32), ...end);
    p.close();
    return p;
  })();
  leaves.push({ whole: tipLeaf });
  return { stem, leaves };
}

// Left branch: from just past the bottom up the left side; the right one mirrors it. They cross under the wreath.
const branches = [branch(72, 232), branch(108, -52)];

// 1. The black outline: every shape drawn wide in black first.
const ink = paint('#000000', CK.PaintStyle.Stroke, OUTLINE);
const inkFill = paint('#000000');
for (const b of branches) {
  canvas.drawPath(b.stem.snapshot(), paint('#000000', CK.PaintStyle.Stroke, 16 + OUTLINE));
  for (const l of b.leaves) {
    canvas.drawPath(l.whole.snapshot(), ink);
    canvas.drawPath(l.whole.snapshot(), inkFill);
  }
}
// 2. Gold on top: the stems, then each leaf with its shaded half and a thin dark midrib.
for (const b of branches) canvas.drawPath(b.stem.snapshot(), paint(STEM, CK.PaintStyle.Stroke, 16));
for (const b of branches)
  for (const l of b.leaves) {
    canvas.drawPath(l.whole.snapshot(), paint(GOLD));
    if (l.shade) canvas.drawPath(l.shade.snapshot(), paint(SHADE));
  }

const png = surface.makeImageSnapshot().encodeToBytes();
const outPath = new URL('../../assets/ui/laurel.png', import.meta.url);
writeFileSync(outPath, png);
console.log('wrote', outPath.pathname, png.length, 'bytes');
