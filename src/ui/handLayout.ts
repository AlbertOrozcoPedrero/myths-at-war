import { CONFIG } from '../config';

/**
 * Where hand cards sit, as card centers in the hand layer (which covers the scene and the shelf under
 * it, `width` x `height`), with a tilt and a scale of the card drawn at `handMaxCardWidth`.
 */
export interface HandSpot {
  x: number;
  y: number;
  rotate: number;
  scale: number;
}

const base = () => CONFIG.ui.handMaxCardWidth;

/** The closed hand: an arch of card tops along the shelf at the bottom of the layer. */
export function shelfSpots(count: number, width: number, height: number): HandSpot[] {
  const { shelfCardWidth: w, shelfOverlap, shelfFanStepDeg, shelfFanMaxDeg, shelfFanDrop, handShelfHeight, cardAspect } = CONFIG.ui;
  const step = w - shelfOverlap;
  const left = (width - (w + step * (count - 1))) / 2;
  const mid = (count - 1) / 2;
  const tilt = mid > 0 ? Math.min(shelfFanStepDeg, shelfFanMaxDeg / mid) : 0;
  const top = height - handShelfHeight + 10;
  return Array.from({ length: count }, (_, i) => ({
    x: left + i * step + w / 2,
    y: top + (w * cardAspect) / 2 + (i - mid) * (i - mid) * shelfFanDrop,
    rotate: (i - mid) * tilt,
    scale: w / base(),
  }));
}

/**
 * The open hand: one fanned row of big cards along the bottom of the layer, however many there are.
 * Cards shrink down to `handMinCardWidth` as the hand grows, then overlap more; the fan's tilt and
 * curve stay within the same bounds for any count.
 */
export function fanSpots(count: number, width: number, height: number): { spots: HandSpot[]; top: number } {
  const { handOverlapShown, handMinCardWidth, cardAspect, handFanBottom } = CONFIG.ui;
  const avail = width - 24;
  // Each card shows `handOverlapShown` of its width under the next one, until cards reach their smallest.
  const fit = avail / (1 + (Math.max(1, count) - 1) * handOverlapShown);
  const w = Math.floor(Math.min(base(), Math.max(Math.min(handMinCardWidth, avail), fit)));
  const step = count > 1 ? Math.min(w + 6, (avail - w) / (count - 1)) : 0;
  const mid = (count - 1) / 2;
  const tilt = mid > 0 ? Math.min(3, 12 / mid) : 0;
  const curve = mid > 0 ? Math.min(2, 24 / (mid * mid)) : 0;
  const cardH = w * cardAspect;
  const top = height - handFanBottom - cardH - 12 - mid * mid * curve;
  const left = (width - (w + step * (count - 1))) / 2;
  const spots: HandSpot[] = Array.from({ length: count }, (_, j) => ({
    x: left + j * step + w / 2,
    y: top + cardH / 2 + (j - mid) * (j - mid) * curve,
    rotate: (j - mid) * tilt,
    scale: w / base(),
  }));
  return { spots, top };
}

/** The spot nearest to a point: where a dragged card would go if dropped there. */
export function nearestSpot(spots: HandSpot[], x: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
  spots.forEach((s, i) => {
    const d = (s.x - x) ** 2 + ((s.y - y) * 2) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/**
 * The hand in your order: cards you've arranged keep their place, new cards go at the end in the order
 * they came, cards that left are dropped.
 */
export function orderedHand(hand: string[], order: string[]): string[] {
  const kept = order.filter((id) => hand.includes(id));
  return [...kept, ...hand.filter((id) => !kept.includes(id))];
}

/** A list with one item moved to a new index. */
export function moveTo<T>(list: T[], item: T, index: number): T[] {
  const rest = list.filter((x) => x !== item);
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, item);
  return rest;
}
