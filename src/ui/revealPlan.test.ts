import { CONFIG } from '../config';
import { applyAction, createGame } from '../engine';
import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { planReveal } from './revealPlan';

describe('oracle reveal playback', () => {
  it('flips each revealed oracle in turn, left to right, and resolves events in place', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = createGame({ seed, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
      s = applyAction(s, { type: 'offer', player: 0, amount: 2 });
      s = applyAction(s, { type: 'offer', player: 1, amount: 1 });
      const prev = s;
      const next = applyAction(s, { type: 'chooseFirst', player: 0, goFirst: true });
      const plan = planReveal(prev, next)!;
      expect(plan.player).toBe(0);
      // Every oracle flips, one after another.
      expect(plan.oracles.map((o) => o.oracle)).toEqual(prev.players[0].oracles.map((_, i) => i));
      const flips = plan.oracles.map((o) => o.flipAt!);
      expect([...flips].sort((a, b) => a - b)).toEqual(flips);
      for (const o of plan.oracles) {
        expect(o.top).toBe(prev.players[0].oracles[o.oracle].cards[0]);
        // An event shown in an oracle went to a discard; it resolves after it flipped.
        for (const e of o.events) {
          expect(next.players.some((pl) => pl.godsDiscard.includes(e.id))).toBe(true);
          expect(e.resolveAt).toBeGreaterThanOrEqual(o.flipAt! + CONFIG.ui.revealFlipMs);
        }
      }
      expect(plan.duration).toBeGreaterThan(flips[flips.length - 1]);
    }
  });

  it('plays nothing when nothing was revealed', () => {
    let s = createGame({ seed: 3, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    const before = s;
    s = applyAction(s, { type: 'offer', player: 0, amount: 2 });
    expect(planReveal(before, s)).toBeNull();
  });
});
