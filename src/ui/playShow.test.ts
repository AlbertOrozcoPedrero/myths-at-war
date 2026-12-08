import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { actingPlayers, applyAction, createGame, type GameState } from '../engine';
import { chooseBotAction } from '../engine/bot';
import { CONFIG } from '../config';
import { addCharacter } from './test/stage';
import { findPlays, makePlay, newLines, playTimeline } from './playShow';

describe('played-card show: finding plays', () => {
  it('finds each card played once it has fully resolved, with its targets and the numbers they had', () => {
    let s = createGame({ seed: 11, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    let rng = 5;
    let start: GameState | null = null;
    const plays: ReturnType<typeof findPlays> = [];
    for (let i = 0; i < 500 && s.phase !== 'gameOver'; i++) {
      const p = actingPlayers(s)[0];
      if (p === undefined) break;
      const pick = chooseBotAction(s, p, rng);
      rng = pick.rng;
      const prev = s;
      s = applyAction(s, pick.action);
      if (!start && !prev.pending && !prev.resolving) start = prev;
      if (!s.pending && !s.resolving) {
        if (start) plays.push(...findPlays(start, s));
        start = null;
      }
    }
    expect(plays.length).toBeGreaterThan(5);
    for (const play of plays) {
      expect(s.defs[play.source.def]).toBeDefined();
      for (const id of Object.keys(play.held)) expect(play.targets.some((t) => t.id === id)).toBe(true);
    }
  });

  it('finds the new lines even when the log was cut to its last lines (online)', () => {
    const s = createGame({ seed: 1, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
    const before = { ...s, log: ['a', 'b', 'c'] };
    expect(newLines(before, { ...s, log: ['a', 'b', 'c', 'd'] })).toBe(3);
    expect(newLines(before, { ...s, log: ['b', 'c', 'd', 'e'] })).toBe(2);
  });
});

describe('played-card show: the card and its targets', () => {
  const s = createGame({ seed: 3, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  const card = (st: GameState, id: string) => ({ id, def: st.cards[id].defId });

  it('holds the old numbers of targets on the board whose numbers changed, not of those that left it', () => {
    const before: GameState = JSON.parse(JSON.stringify(s));
    const char = addCharacter(before, 0, 'pantheon', { power: 1 });
    const inHand = before.players[0].hand[0];
    const after: GameState = JSON.parse(JSON.stringify(before));
    after.cards[char].power += 2;
    after.players[0].hand = after.players[0].hand.filter((id) => id !== inHand);
    after.players[0].designDiscard.push(inHand);
    const play = makePlay(before, after, 1, card(before, before.players[1].pantheonId), [card(before, char), card(before, inHand)]);
    expect(Object.keys(play.held)).toEqual([char]);
    expect(play.held[char].power).toBe(before.cards[char].power);
  });

  it('times the slide in, the pulse and the slide out', () => {
    const u = CONFIG.ui;
    const t = playTimeline(1);
    expect(t.pulseAt).toBe(u.playInMs);
    expect(t.ms).toBe(u.playInMs + u.playPulseMs + u.playStayMs + u.playOutMs);
    expect(playTimeline(0.5).ms).toBe(Math.round(t.ms * 0.5));
  });
});
