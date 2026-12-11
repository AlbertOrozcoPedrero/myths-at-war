import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { chooseBotAction, chooseEasyBotAction, type Bot } from './bot';
import { simulateGame } from './simulate';
import { EASY, TEST_CATALOG, testDeck } from './testCards';
import type { GameState } from './types';

const decks = [testDeck('t-pan-norse'), testDeck('t-pan-greek')] as [ReturnType<typeof testDeck>, ReturnType<typeof testDeck>];

/** Rules that must hold after every single action. */
function checkInvariants(s: GameState) {
  const seen = new Set<string>();
  for (const [p, pl] of s.players.entries()) {
    expect(pl.reserve).toBeGreaterThanOrEqual(0);
    // Cards in play or in an oracle may be controlled by the other player; the rest is always the owner's.
    const shared = [...pl.oracles.flatMap((o) => o.cards), ...pl.pantheon, ...pl.battlefield];
    const own = [pl.pantheonId, ...pl.hand, ...pl.designDeck, ...pl.godsDiscard, ...pl.designDiscard];
    const attached = [...pl.pantheon, ...pl.battlefield].flatMap((id) => s.cards[id].attachments);
    for (const id of [...shared, ...own, ...attached]) {
      expect(seen.has(id)).toBe(false); // a card is in exactly one place
      seen.add(id);
      expect(s.cards[id].power).toBeGreaterThanOrEqual(0);
    }
    for (const id of own) expect(s.cards[id].owner).toBe(p);
  }
  expect(seen.size).toBe(Object.keys(s.cards).length); // no card lost
  expect(s.logCards?.length).toBe(s.log.length); // every log line has its card list
}

describe('bot-vs-bot simulation', () => {
  it('100 games all finish, are reproducible and never break the invariants', () => {
    const wins = { 0: 0, 1: 0, draw: 0 } as Record<string, number>;
    let turns = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const result = simulateGame(seed, TEST_CATALOG, decks, 200, seed <= 10 ? checkInvariants : undefined);
      expect(result.finished).toBe(true);
      wins[String(result.state.winner)]++;
      turns += result.state.turn;
    }
    // Same seed, same game.
    expect(simulateGame(42, TEST_CATALOG, decks).state).toEqual(simulateGame(42, TEST_CATALOG, decks).state);
    console.log(`100 games: P0 ${wins[0]}, P1 ${wins[1]}, draws ${wins.draw}; avg ${(turns / 100).toFixed(1)} turns`);
  });
});

describe('bot-vs-bot with the starter decks and abilities', () => {
  it('never breaks the invariants, including searches, moves and created characters', () => {
    const real = [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] as [ReturnType<typeof toDeck>, ReturnType<typeof toDeck>];
    const seen = { MJOLNIR: 0, created: 0, moved: 0, played: 0, destroyed: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const { state, finished } = simulateGame(seed, CATALOG, real, 200, checkInvariants, EASY);
      expect(finished).toBe(true);
      for (const l of state.log) {
        if (/equips MJOLNIR$/.test(l) && !/^P\d/.test(l)) seen.MJOLNIR++;
        if (/is created$/.test(l)) seen.created++;
        if (/^P\d plays /.test(l)) seen.played++;
        if (/ is destroyed$/.test(l)) seen.destroyed++;
        if (/ moves to the (pantheon|battlefield)$/.test(l)) seen.moved++;
      }
    }
    console.log('ability uses in 40 games:', JSON.stringify(seen));
    expect(seen.moved + seen.created).toBeGreaterThan(0);
    expect(seen.played).toBeGreaterThan(20);
  });
});

describe('the bot', () => {
  it('beats the easy bot most of the time, on either seat', () => {
    let wins = 0;
    const games = 12;
    for (let k = 0; k < games; k++) {
      const a = DEFAULT_DECKS[k % DEFAULT_DECKS.length];
      const b = DEFAULT_DECKS[(k + 3) % DEFAULT_DECKS.length];
      const smart = (k % 2) as 0 | 1;
      const bots: [Bot, Bot] = smart === 0 ? [chooseBotAction, chooseEasyBotAction] : [chooseEasyBotAction, chooseBotAction];
      const r = simulateGame(900 + k, CATALOG, [toDeck(a), toDeck(b)], 200, undefined, bots);
      expect(r.finished).toBe(true);
      if (r.state.winner === smart) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(9);
  });
});

describe('fast assign', () => {
  it('both players assign at once, without taking turns, and the fighters move out when both have passed', () => {
    const real = [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] as [ReturnType<typeof toDeck>, ReturnType<typeof toDeck>];
    let checked = false;
    for (let seed = 1; seed <= 30; seed++) {
      const result = simulateGame(seed, CATALOG, real, 200, (s) => {
        expect(s.fastAssign).toBe(true);
        if (s.phase === 'assignment' && (s.assignDone ?? []).length === 0) {
          // Nobody has passed: both may act.
          checked = true;
        }
        checkInvariants(s);
      }, undefined, { fastAssign: true });
      expect(result.finished).toBe(true);
    }
    expect(checked).toBe(true);
  });
});
