import { CATALOG } from '../../data/catalog';

/**
 * The main screen's show: a list of gods for each side, each side cycling through its own list.
 * Made with the main screen editor (long-press the title): its "Copy config" gives this exact shape.
 *
 * Placement is in units of the stage height, so it looks the same on every phone height:
 * - `zoom`: the art's height (1 = the stage height);
 * - `x`: from the screen's outer edge (left edge for the left side, right edge for the right side) to
 *   the art's outer edge, so the same numbers mirror between the sides; negative pushes it off screen;
 * - `y`: from the top of the stage to the art's top edge;
 * - `flip`: mirrored, to make a god look the other way.
 */
export interface HomeCard {
  id: string;
  /** The card's name, only to make a copied config readable (ignored). */
  name?: string;
  zoom: number;
  x: number;
  y: number;
  flip: boolean;
}

export interface HomeShow {
  /** How long each god stays before the next one on its side comes in. */
  stayMs: number;
  /** How long a new god takes to fade in. */
  fadeMs: number;
  /** Extra wait before each side's first change (0 for both: they change together). */
  delayMs: { left: number; right: number };
  left: HomeCard[];
  right: HomeCard[];
}

export type Side = 'left' | 'right';

const card = (id: string, zoom: number, x: number, y: number, flip = false): HomeCard => ({ id, zoom, x, y, flip });

export const HOME_SHOW: HomeShow = {
  stayMs: 6000,
  fadeMs: 1300,
  delayMs: { left: 0, right: 3000 },
  left: [
    card('JC001', 1, -0.588, -0.008), // Amaterasu
    card('NC006', 1, -0.531, -0.018), // Baldr
    card('GC009', 0.9, -0.418, -0.036), // Athena
    card('JC019', 1, -0.567, -0.024), // Otohime
    card('GC015', 1, -0.521, -0.086), // Dionysus
    card('GS002', 0.95, -0.504, -0.007), // Melpomene
    card('JC007B', 1, -0.581, -0.008), // O-Tengu
    card('GA016', 1.061, -0.46, -0.012), // The Music of Orpheus
    card('NC002', 1, -0.603, -0.061), // Thor
    card('JC018', 1, -0.637, -0.041), // Koitashi
  ],
  right: [
    card('GC010', 1, -0.478, -0.016), // Hera
    card('AC005', 0.95, -0.554, -0.002), // Chicomecoatl
    card('NC017', 0.95, -0.534, -0.002), // Hela
    card('GS001', 0.95, -0.268, -0.009), // Calliope
    card('AC008', 0.85, -0.504, -0.001), // Tezcatlipoca
    card('JA009', 1.25, -0.739, -0.143), // Enlightenment
    card('GS003', 0.95, -0.417, -0.003, true), // Clio
    card('AC013', 1, -0.622, -0.007, true), // Xochiquetzal
    card('GC024', 0.9, -0.569, -0.006, true), // Galatea
    card('JA007', 1.1, -0.526, -0.108, true), // New Oracle
  ],
};

/** A card just added in the editor: the art's middle third on screen, its top at the top of the stage. */
export function newCard(id: string): HomeCard {
  return { id, zoom: 1, x: -0.5, y: 0, flip: false };
}

/** The show as text to copy, with each card's name for reading. */
export function showToText(show: HomeShow): string {
  const cards = (list: HomeCard[]) =>
    list.map((c) => `    ${JSON.stringify({ id: c.id, name: CATALOG[c.id]?.name, zoom: round(c.zoom), x: round(c.x), y: round(c.y), flip: c.flip })}`).join(',\n');
  return [
    '{',
    `  "stayMs": ${show.stayMs},`,
    `  "fadeMs": ${show.fadeMs},`,
    `  "delayMs": ${JSON.stringify(show.delayMs)},`,
    '  "left": [',
    cards(show.left),
    '  ],',
    '  "right": [',
    cards(show.right),
    '  ]',
    '}',
  ].join('\n');
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Reads a copied config back; an error message if it isn't one. */
export function textToShow(text: string): HomeShow | string {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return "That isn't a config (it should start with { and end with }).";
  }
  const o = raw as Partial<HomeShow> | null;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  if (!o || !num(o.stayMs) || !num(o.fadeMs) || !o.delayMs || !num(o.delayMs.left) || !num(o.delayMs.right)) return 'The timing is missing or broken.';
  const cards = (list: unknown, side: Side): HomeCard[] | string => {
    if (!Array.isArray(list)) return `The ${side} side is missing.`;
    const out: HomeCard[] = [];
    for (const c of list as Partial<HomeCard>[]) {
      if (!c || typeof c.id !== 'string' || !CATALOG[c.id]) return `Unknown card on the ${side} side: ${String(c?.id)}.`;
      if (!num(c.zoom) || !num(c.x) || !num(c.y)) return `Broken placement for ${c.id}.`;
      out.push({ id: c.id, zoom: c.zoom!, x: c.x!, y: c.y!, flip: !!c.flip });
    }
    return out;
  };
  const left = cards(o.left, 'left');
  if (typeof left === 'string') return left;
  const right = cards(o.right, 'right');
  if (typeof right === 'string') return right;
  return { stayMs: o.stayMs!, fadeMs: o.fadeMs!, delayMs: { left: o.delayMs.left, right: o.delayMs.right }, left, right };
}

const mythologyOf = (id: string | undefined) => (id ? CATALOG[id]?.mythology : undefined);

/**
 * The next god on a side (its place in `cards`): random, never the one showing (`now`, -1 for none),
 * never of the same mythology as the god on the other side (`other`), and each god once before any
 * comes back (`seen` remembers this round; it's updated). -1 when no god can come in.
 */
export function nextGod(cards: HomeCard[], now: number, other: string | undefined, seen: Set<number>, random: () => number = Math.random): number {
  const war = mythologyOf(other);
  const ok = (i: number) => i !== now && (!war || mythologyOf(cards[i].id) !== war);
  let pool = cards.map((_, i) => i).filter((i) => ok(i) && !seen.has(i));
  if (pool.length === 0) {
    seen.clear();
    pool = cards.map((_, i) => i).filter(ok);
  }
  if (pool.length === 0) return -1;
  const pick = pool[Math.floor(random() * pool.length)];
  seen.add(pick);
  return pick;
}
