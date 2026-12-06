import { CARD_ART } from '../cardArt';
import { CATALOG } from '../../data/catalog';
import { HOME_SHOW, nextGod, showToText, textToShow } from './homeShow';

test('every god of the main screen has art', () => {
  const missing = [...HOME_SHOW.left, ...HOME_SHOW.right].filter((c) => !CARD_ART[c.id]).map((c) => c.id);
  expect(missing).toEqual([]);
});

test('a copied config reads back as the same show', () => {
  expect(textToShow(showToText(HOME_SHOW))).toEqual(HOME_SHOW);
});

test('a broken config gives a message, not a show', () => {
  expect(typeof textToShow('hello')).toBe('string');
  expect(typeof textToShow(showToText({ ...HOME_SHOW, left: [{ id: 'NOPE', zoom: 1, x: 0, y: 0, flip: false }] }))).toBe('string');
});

test('the main screen never shows two gods of the same mythology facing each other', () => {
  const myth = (id: string) => CATALOG[id].mythology;
  const seen = { left: new Set<number>(), right: new Set<number>() };
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const now = { left: -1, right: -1 };
  const id = (side: 'left' | 'right') => HOME_SHOW[side][now[side]]?.id;
  for (let step = 0; step < 2000; step++) {
    const side = step % 3 === 0 ? 'right' : 'left';
    const other = side === 'left' ? 'right' : 'left';
    const next = nextGod(HOME_SHOW[side], now[side], id(other), seen[side], random);
    if (next >= 0) now[side] = next;
    if (id('left') && id('right')) expect(myth(id('left')!)).not.toBe(myth(id('right')!));
  }
});
