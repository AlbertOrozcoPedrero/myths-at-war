import { CATALOG } from '../data/catalog';
import { simulateGame } from './simulate';
import { EASY } from './testCards';
import type { Deck, GameState } from './types';

/**
 * Bot-vs-bot games with every card in the game: one test deck per mythology
 * (its pantheons, characters, resources, events, equipment and actions, plus the
 * gray and unaligned cards), so every ability gets used by the bots.
 */
const defs = Object.values(CATALOG).filter((d) => !d.unplayable);
const GODS = ['character', 'resource', 'event'];

function deckFor(letters: string[], pantheonIndex: number): Deck {
  const mine = defs.filter((d) => letters.includes(d.code![0]) || d.code![0] === 'X' || d.code![0] === 'U');
  const pantheons = mine.filter((d) => d.kind === 'pantheon' && letters.includes(d.code![0]));
  // A different slice of the mythology's cards each game, so every card gets played.
  const fill = (ids: string[], size: number) => Array.from({ length: size }, (_, i) => ids[(i + pantheonIndex * size) % ids.length]);
  return {
    pantheon: pantheons[pantheonIndex % pantheons.length].id,
    gods: fill(mine.filter((d) => GODS.includes(d.kind)).map((d) => d.id), 20),
    design: fill(mine.filter((d) => !GODS.includes(d.kind) && d.kind !== 'pantheon').map((d) => d.id), 30),
  };
}

/** Rules that must hold after every action. */
function check(s: GameState) {
  const seen = new Set<string>();
  for (const pl of s.players) {
    if (pl.reserve < 0) throw new Error(`reserve ${pl.reserve} after: ${s.log.slice(-8).join(" | ")}`);
    const attached = [...pl.pantheon, ...pl.battlefield].flatMap((id) => s.cards[id].attachments);
    for (const id of [...pl.oracles.flatMap((o) => [...o.cards, ...(o.news ?? [])]), ...(pl.exile ?? []), ...pl.pantheon, ...pl.battlefield, ...pl.hand, ...pl.designDeck, ...pl.godsDiscard, ...pl.designDiscard, ...attached]) {
      expect(seen.has(id)).toBe(false);
      seen.add(id);
      if (s.cards[id].power < 0) throw new Error(`${s.defs[s.cards[id].defId].name} has ${s.cards[id].power} POWER after: ${s.log.slice(-6).join(' | ')}`);
    }
    for (const id of [...pl.hand, ...pl.designDeck, ...pl.godsDiscard, ...pl.designDiscard]) expect(s.players[s.cards[id].owner]).toBe(pl);
  }
  expect(seen.size + 2).toBe(Object.keys(s.cards).length);
}

// A mythology joins once it has a playable pantheon (ERA II cards are encoded bit by bit).
const MYTHS = [['N'], ['J'], ['G'], ['A'], ['E'], ['C'], ['K', 'N'], ['H'], ['M'], ['T'], ['V']].filter((l) =>
  defs.some((d) => d.kind === 'pantheon' && l.includes(d.code![0])),
);

describe('bot-vs-bot with every card', () => {
  it('games between all mythologies finish without breaking the rules', () => {
    const used = new Set<string>();
    let games = 0;
    for (let a = 0; a < MYTHS.length; a++)
      for (let b = 0; b < MYTHS.length; b++) {
        if (a === b) continue;
        for (let seed = 1; seed <= 3; seed++) {
          const decks: [Deck, Deck] = [deckFor(MYTHS[a], seed + b), deckFor(MYTHS[b], seed + a)];
          const { state, finished } = simulateGame(seed * 100 + a * 10 + b, CATALOG, decks, 200, check, EASY);
          expect(finished).toBe(true);
          games++;
          for (const l of state.log) {
            const m = /^P\d (?:uses|plays) (.+)$/.exec(l) ?? /^(.+) resolves$/.exec(l);
            if (m) used.add(m[1]);
          }
        }
      }
    const withAbilities = new Set(defs.filter((d) => (d.effects ?? []).some(Boolean)).map((d) => d.name));
    const unused = [...withAbilities].filter((n) => !used.has(n));
    console.log(`${games} games; ${used.size} of ${withAbilities.size} cards with abilities were used. Never used: ${unused.join(', ')}`);
    expect(used.size).toBeGreaterThan(withAbilities.size * 0.6);
  });
});
