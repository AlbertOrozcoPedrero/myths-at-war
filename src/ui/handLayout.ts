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

/** The open hand: one or two fanned rows of big cards along the bottom of the layer. */
export function fanSpots(count: number, width: number, height: number): { spots: HandSpot[]; top: number } {
  const { handPerRow, handOverlapShown, cardAspect, handFanBottom } = CONFIG.ui;
  const rows = count > handPerRow ? 2 : 1;
  const perRow = Math.max(1, Math.ceil(count / rows));
  const avail = width - 24;
  // Each card shows `handOverlapShown` of its width under the next one.
  const w = Math.floor(Math.min(base(), avail / (1 + (perRow - 1) * handOverlapShown)));
  const step = perRow > 1 ? Math.min(w + 6, (avail - w) / (perRow - 1)) : 0;
  const rowH = w * cardAspect + 12;
  const top = height - handFanBottom - rows * rowH;
  const spots: HandSpot[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / perRow);
    const inRow = Math.min(perRow, count - r * perRow);
    const j = i - r * perRow;
    const mid = (inRow - 1) / 2;
    const left = (width - (w + step * (inRow - 1))) / 2;
    spots.push({
      x: left + j * step + w / 2,
      y: top + r * rowH + (w * cardAspect) / 2 + (j - mid) * (j - mid) * 2,
      rotate: (j - mid) * 3,
      scale: w / base(),
    });
  }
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
