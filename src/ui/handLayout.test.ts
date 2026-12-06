import { CONFIG } from '../config';
import { fanSpots, moveTo, nearestSpot, orderedHand, shelfSpots } from './handLayout';

test('your hand order: arranged cards keep their place, new cards go last, played cards drop out', () => {
  expect(orderedHand(['a', 'b', 'c', 'd'], ['c', 'a', 'x'])).toEqual(['c', 'a', 'b', 'd']);
  expect(orderedHand(['a', 'b'], [])).toEqual(['a', 'b']);
});

test('moving a card to a new place', () => {
  expect(moveTo(['a', 'b', 'c', 'd'], 'a', 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(moveTo(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
  expect(moveTo(['a', 'b', 'c'], 'b', 9)).toEqual(['a', 'c', 'b']);
});

test('the open hand fits the screen and sits above the bottom; the closed one is on the shelf', () => {
  const { spots, top } = fanSpots(7, 390, 600);
  const w = spots[0].scale * CONFIG.ui.handMaxCardWidth;
  expect(spots).toHaveLength(7);
  for (const s of spots) {
    expect(s.x - w / 2).toBeGreaterThanOrEqual(0);
    expect(s.x + w / 2).toBeLessThanOrEqual(390);
  }
  expect(top).toBeGreaterThan(0);
  // One row, even for a big hand: all cards at about the same height, each to the right of the last.
  const big = fanSpots(11, 390, 600).spots;
  for (let i = 1; i < big.length; i++) expect(big[i].x).toBeGreaterThan(big[i - 1].x);
  const bw = big[0].scale * CONFIG.ui.handMaxCardWidth;
  expect(big[0].x - bw / 2).toBeGreaterThanOrEqual(0);
  expect(big[10].x + bw / 2).toBeLessThanOrEqual(390);
  for (const s of shelfSpots(5, 390, 600)) expect(s.y).toBeGreaterThan(600 - CONFIG.ui.handShelfHeight);
  expect(nearestSpot(spots, spots[3].x, spots[3].y)).toBe(3);
});
