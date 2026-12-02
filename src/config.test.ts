import { movesForTurn } from './config';

describe('movesForTurn', () => {
  it('follows the distribution table and caps at turn 3+', () => {
    expect([movesForTurn(1, true), movesForTurn(1, false)]).toEqual([1, 2]);
    expect([movesForTurn(2, true), movesForTurn(2, false)]).toEqual([3, 4]);
    expect([movesForTurn(3, true), movesForTurn(9, false)]).toEqual([5, 5]);
  });
});
