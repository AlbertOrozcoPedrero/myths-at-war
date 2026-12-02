import { CONFIG } from "../config";

export interface FitResult {
  cols: number;
  rows: number;
  cardWidth: number;
  cardHeight: number;
}

/**
 * The fit rule: try every column count and keep the layout with the largest
 * card that fits in the area, capped at `maxWidth`.
 */
export function fitGrid(
  width: number,
  height: number,
  count: number,
  maxWidth: number,
  aspect: number = CONFIG.ui.cardAspect,
  gap: number = CONFIG.ui.gridGap,
): FitResult {
  if (count <= 0 || width <= 0 || height <= 0)
    return { cols: 0, rows: 0, cardWidth: 0, cardHeight: 0 };
  const layouts: FitResult[] = [];
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    if (cols > 1 && Math.ceil(count / (cols - 1)) === rows) continue; // same rows, more empty slots
    const byWidth = (width - (cols - 1) * gap) / cols;
    const byHeight = (height - (rows - 1) * gap) / rows / aspect;
    const w = Math.max(0, Math.floor(Math.min(byWidth, byHeight, maxWidth)));
    layouts.push({
      cols,
      rows,
      cardWidth: w,
      cardHeight: Math.floor(w * aspect),
    });
  }
  // Largest card wins, but fewer rows are preferred when cards are nearly as big:
  // a single row of 4 oracles reads better than a 2×2 block of slightly bigger ones.
  const biggest = Math.max(...layouts.map((l) => l.cardWidth));
  const good = layouts.filter(
    (l) => l.cardWidth >= biggest * CONFIG.ui.fewerRowsTolerance,
  );
  return good.reduce((a, b) =>
    b.rows < a.rows || (b.rows === a.rows && b.cardWidth > a.cardWidth) ? b : a,
  );
}

export type Detail = "large" | "medium" | "small";

/** How much a card shows at a given width. */
export function detailFor(cardWidth: number): Detail {
  const { large, medium } = CONFIG.ui.detailMinWidth;
  return cardWidth >= large
    ? "large"
    : cardWidth >= medium
      ? "medium"
      : "small";
}
