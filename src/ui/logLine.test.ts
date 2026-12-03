import { logLine } from './components/Overlays';

describe('event lines', () => {
  it('say You and Opponent from your side', () => {
    expect(logLine('P1 reveals HORUS', 1)).toBe('You reveal HORUS');
    expect(logLine('P1 reveals HORUS', 0)).toBe('Opponent reveals HORUS');
    expect(logLine('P0: MILO enters the pantheon', 0)).toBe('You: MILO enters the pantheon');
    expect(logLine('Offers: P0 3, P1 1', 1)).toBe('Offers: Opponent 3, You 1');
  });
});
