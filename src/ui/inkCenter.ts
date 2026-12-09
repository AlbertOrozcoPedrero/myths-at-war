import { Platform } from 'react-native';
import { CONFIG } from '../config';

/** The font react-native-web gives every Text (its "System" stack). */
const WEB_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const cache = new Map<string, { dx: number; dy: number }>();
let ctx: CanvasRenderingContext2D | null | undefined;

/**
 * How far to move one line of text (in a box `lineHeight` tall, centered with textAlign) so its ink, not its line
 * box, sits on the box's center: a font's digits sit off its line box's middle, by a different amount in every font.
 * On the web it's measured with the browser's own font (canvas `measureText`), so it's right whatever font the
 * player's system has; on phones a fixed share of the font size (`badgeDigitNudge`).
 */
export function inkNudge(text: string, fontSize: number, lineHeight: number, weight = 'bold'): { dx: number; dy: number } {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return { dx: 0, dy: fontSize * CONFIG.ui.badgeDigitNudge };
  const key = `${text}|${fontSize}|${lineHeight}|${weight}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (ctx === undefined) ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return { dx: 0, dy: 0 };
  ctx.font = `${weight} ${fontSize}px ${WEB_FONT}`;
  ctx.textAlign = 'center';
  const m = ctx.measureText(text);
  // The browser puts the baseline at half the leading plus the font's ascent; the ink is centered on the middle
  // of its own ascent and descent.
  const baseline = (lineHeight - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  const inkMiddle = baseline - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  const out = { dx: -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, dy: lineHeight / 2 - inkMiddle };
  cache.set(key, out);
  return out;
}
