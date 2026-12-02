import { detailFor, fitGrid } from './fit';
import { homeScene, neighbourScene } from './scenes';

describe('fitGrid', () => {
  it('puts a few cards in one row at max size', () => {
    expect(fitGrid(340, 300, 4, 88, 1.4, 6)).toEqual({ cols: 4, rows: 1, cardWidth: 80, cardHeight: 112 });
    expect(fitGrid(340, 300, 1, 88, 1.4, 6).cardWidth).toBe(88);
  });

  it('wraps into a grid as the count grows and always fits the area', () => {
    for (const n of [5, 9, 12, 20, 30, 45]) {
      const f = fitGrid(320, 260, n, 76, 1.4, 6);
      expect(f.cols * f.rows).toBeGreaterThanOrEqual(n);
      expect(f.cols * f.cardWidth + (f.cols - 1) * 6).toBeLessThanOrEqual(320);
      expect(f.rows * f.cardHeight + (f.rows - 1) * 6).toBeLessThanOrEqual(260);
      expect(f.cardWidth).toBeGreaterThan(0);
    }
    expect(fitGrid(320, 260, 30, 76, 1.4, 6).cardWidth).toBeLessThan(fitGrid(320, 260, 9, 76, 1.4, 6).cardWidth);
  });

  it('handles empty input', () => {
    expect(fitGrid(320, 260, 0, 76).cols).toBe(0);
    expect(fitGrid(0, 260, 3, 76).cardWidth).toBe(0);
  });

  it('picks the detail level from the card width', () => {
    expect([detailFor(80), detailFor(45), detailFor(20)]).toEqual(['large', 'medium', 'small']);
  });
});

describe('scenes', () => {
  it('maps phases to home scenes', () => {
    expect(homeScene('oracle')).toBe('oracles');
    expect(homeScene('influence')).toBe('pantheon');
    expect(homeScene('assignment')).toBe('pantheon');
    expect(homeScene('confrontation')).toBe('battle');
  });

  it('swipes to neighbours and stops at the ends', () => {
    expect(neighbourScene('pantheon', 1)).toBe('battle');
    expect(neighbourScene('oracles', -1)).toBe('oracles');
  });
});
