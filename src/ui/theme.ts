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
  me: '#5aa9e6',
  opponent: '#e8735f',
  target: '#7cf0a0',
  cardBack: '#2b2140',
  danger: '#e06c5a',
};

export const MYTHOLOGY_COLORS: Record<Mythology, string> = {
  norse: '#4f7fb8',
  japanese: '#c8485a',
  egyptian: '#d4a73c',
  aztec: '#3f9a6b',
  greek: '#e2e0d5',
  cthulhu: '#3f8f8a',
  celtic: '#6aa84f',
  gray: '#8a8a94',
};

/** Pixel-style frame: square corners, solid 2px borders. */
export const PIXEL_BORDER = { borderWidth: 2, borderRadius: 2 } as const;
