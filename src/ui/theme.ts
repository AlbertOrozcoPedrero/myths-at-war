import type { Mythology } from '../engine';

/** Board colors. Dark, high contrast, chunky pixel-style borders. */
export const COLORS = {
  bg: '#14111c',
  panel: '#1e1929',
  panelHigh: '#2a2338',
  border: '#3d3452',
  text: '#ece6f7',
  muted: '#9b91b4',
  gold: '#f2d16b',
  /** The pulse around cards you can use or pick. */
  glow: '#ffffff',
  /** Floating POWER changes: gained, lost. */
  powerUp: '#5ee07a',
  powerDown: '#ff5a5a',
  /** A burning event card browns. */
  scorch: '#5a2a08',
  ember: '#ffb03b',
  me: '#5aa9e6',
  opponent: '#e8735f',
  target: '#7cf0a0',
  cardBack: '#2b2140',
  danger: '#e06c5a',
  /** The glow of a character going to battle. */
  battle: '#ff4a3a',
};

export const MYTHOLOGY_COLORS: Record<Mythology, string> = {
  norse: '#4f7fb8',
  japanese: '#c8485a',
  egyptian: '#d4a73c',
  aztec: '#3f9a6b',
  greek: '#e2e0d5',
  cthulhu: '#3f8f8a',
  celtic: '#6aa84f',
  hindu: '#ff9933',
  sumerian: '#2d5fa8',
  'native': '#3fb8a4',
  voodoo: '#6b2d8f',
  gray: '#8a8a94',
};

/**
 * Frame color by card type. Characters (and pantheons) use their mythology's
 * color instead (see cardStyle.typeColor).
 */
export const TYPE_COLORS = {
  event: '#e8892b',
  resource: '#8e5bd0',
  action: '#c63a36',
  equipment: '#3aa856',
  summon: '#27408f',
} as const;

/** Pixel-style frame: square corners, solid 2px borders. */
export const PIXEL_BORDER = { borderWidth: 2, borderRadius: 2 } as const;

/**
 * Equipment hint on a character in play: one small icon per piece of equipment, by its type (trait).
 * U+FE0E asks for the plain text glyph, not a color emoji.
 */
export const GEAR_ICONS: Record<string, string> = {
  WEAPON: '\u2694\uFE0E',
  ARMOR: '\u265C\uFE0E',
  AMULET: '\u2742',
  CHARIOT: '\u2638\uFE0E',
  BOOK: '\u2756',
  POISON: '\u2620\uFE0E',
  CAULDRON: '\u2668\uFE0E',
};
export const GEAR_ICON_DEFAULT = '\u2726';
