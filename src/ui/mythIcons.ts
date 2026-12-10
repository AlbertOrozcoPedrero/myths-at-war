import type { Mythology } from '../engine';

/**
 * One pixel-art icon per mythology (16 x 16, `X` = filled). Drawn as a dark
 * silhouette, like the symbols behind the STRENGTH number on the printed cards
 * (Norse hammer, Japanese torii). Used in the spotlight's STRENGTH badge; meant
 * for pantheons and other mythology marks too. Gray (neutral) cards have none.
 */
export const MYTH_ICONS: Partial<Record<Mythology, readonly string[]>> = {
  // Mjölnir
  norse: [
    '................',
    '.......XX.......',
    '.XXXXXXXXXXXXXX.',
    '.XXXXXXXXXXXXXX.',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    '.XXXXXXXXXXXXXX.',
    '.XXXXXXXXXXXXXX.',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '.....XXXXXX.....',
    '......XXXX......',
  ],
  // Torii gate
  japanese: [
    'XX............XX',
    'XXXXXXXXXXXXXXXX',
    '.XXXXXXXXXXXXXX.',
    '...XX......XX...',
    '...XX..XX..XX...',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    '...XX......XX...',
    '...XX......XX...',
    '...XX......XX...',
    '...XX......XX...',
    '...XX......XX...',
    '...XX......XX...',
    '...XX......XX...',
    '..XXXX....XXXX..',
    '..XXXX....XXXX..',
  ],
  // Ankh
  egyptian: [
    '.....XXXXXX.....',
    '....XXXXXXXX....',
    '...XXX....XXX...',
    '...XX......XX...',
    '...XX......XX...',
    '...XXX....XXX...',
    '....XXX..XXX....',
    '.....XXXXXX.....',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '.....XXXXXX.....',
  ],
  // Step pyramid with its temple and stairs
  aztec: [
    '................',
    '................',
    '....XXXXXXXX....',
    '.....X.XX.X.....',
    '.....XXXXXX.....',
    '....XXX..XXX....',
    '....XXX..XXX....',
    '....XXX..XXX....',
    '..XXXXX..XXXXX..',
    '..XXXXX..XXXXX..',
    '..XXXXX..XXXXX..',
    'XXXXXXX..XXXXXXX',
    'XXXXXXX..XXXXXXX',
    'XXXXXXXXXXXXXXXX',
    '................',
    '................',
  ],
  // Temple
  greek: [
    '.......XX.......',
    '.....XXXXXX.....',
    '...XXXXXXXXXX...',
    '.XXXXXXXXXXXXXX.',
    'XXXXXXXXXXXXXXXX',
    '................',
    'XXXXXXXXXXXXXXXX',
    '.XX..XX..XX..XX.',
    '.XX..XX..XX..XX.',
    '.XX..XX..XX..XX.',
    '.XX..XX..XX..XX.',
    '.XX..XX..XX..XX.',
    '.XX..XX..XX..XX.',
    'XXXXXXXXXXXXXXXX',
    '................',
    'XXXXXXXXXXXXXXXX',
  ],
  // A tentacled head
  cthulhu: [
    '.....XXXXXX.....',
    '...XXXXXXXXXX...',
    '..XXXXXXXXXXXX..',
    '..XXXXXXXXXXXX..',
    '.XXX..XXXX..XXX.',
    '.XXX..XXXX..XXX.',
    '.XXXXXXXXXXXXXX.',
    '..XXXXXXXXXXXX..',
    '..XX.XX..XX.XX..',
    '.XX..XX..XX..XX.',
    '.XX..XX..XX..XX.',
    'XX...XX..XX...XX',
    'XX..XX....XX..XX',
    'X...XX....XX...X',
    'X..XX......XX..X',
    '..XX........XX..',
  ],
  // Celtic cross
  celtic: [
    '......XXXX......',
    '......XXXX......',
    '....XXXXXXXX....',
    '...XX.XXXX.XX...',
    '..XX..XXXX..XX..',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    '..XX..XXXX..XX..',
    '...XX.XXXX.XX...',
    '....XXXXXXXX....',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '......XXXX......',
    '.....XXXXXX.....',
    '....XXXXXXXX....',
  ],
  // Lotus
  hindu: [
    '.......XX.......',
    '......XXXX......',
    '......XXXX......',
    '..X...XXXX...X..',
    '..XX..XXXX..XX..',
    '..XXX.XXXX.XXX..',
    '...XXX.XX.XXX...',
    'X...XXXXXXXX...X',
    'XX...XXXXXX...XX',
    'XXX..XXXXXX..XXX',
    '.XXX..XXXX..XXX.',
    '..XXXXXXXXXXXX..',
    '....XXXXXXXX....',
    '................',
    '.XXXXXXXXXXXXXX.',
    '...XXXXXXXXXX...',
  ],
  // Eight-pointed star (Inanna)
  sumerian: [
    '.......XX.......',
    '.......XX.......',
    '.X.....XX.....X.',
    '..XX...XX...XX..',
    '...XXX.XX.XXX...',
    '....XXXXXXXX....',
    '.....XXXXXX.....',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    '.....XXXXXX.....',
    '....XXXXXXXX....',
    '...XXX.XX.XXX...',
    '..XX...XX...XX..',
    '.X.....XX.....X.',
    '.......XX.......',
    '.......XX.......',
  ],
  // Feather
  native: [
    '.............XX.',
    '...........XXXX.',
    '..........XXXXX.',
    '.........XX.XXX.',
    '........XXXXXX..',
    '.......XX.XXX...',
    '......XXXXXX....',
    '.....XX.XXX.....',
    '....XXXXXX......',
    '....XXXXX.......',
    '...XXXX.........',
    '...XXX..........',
    '..XX............',
    '..X.............',
    '.X..............',
    'X...............',
  ],
  // Skull
  voodoo: [
    '................',
    '....XXXXXXXX....',
    '..XXXXXXXXXXXX..',
    '.XXXXXXXXXXXXXX.',
    '.XXXXXXXXXXXXXX.',
    'XXXXXXXXXXXXXXXX',
    'XXX...XXXX...XXX',
    'XXX...XXXX...XXX',
    'XXX...XXXX...XXX',
    '.XXXXXXXXXXXXXX.',
    '..XXXXX..XXXXX..',
    '...XXXXXXXXXX...',
    '...X.X.XX.X.X...',
    '...XXXXXXXXXX...',
    '....XXXXXXXX....',
    '................',
  ],
};

/** An icon as filled runs per row: [row, first column, length]. Fewer views than one per pixel. */
export function iconRuns(grid: readonly string[]): [number, number, number][] {
  const runs: [number, number, number][] = [];
  grid.forEach((line, y) => {
    let x = 0;
    while (x < line.length) {
      if (line[x] !== 'X') { x++; continue; }
      const start = x;
      while (line[x] === 'X') x++;
      runs.push([y, start, x - start]);
    }
  });
  return runs;
}
