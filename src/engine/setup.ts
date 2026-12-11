import { CONFIG } from '../config';
import { shuffle } from './rng';
import type { CardCatalog, CardInstance, Deck, GameState, Oracle, PlayerId, PlayerState } from './types';

export interface NewGameOptions {
  seed: number;
  catalog: CardCatalog;
  decks: [Deck, Deck];
  /** Fast assign: both players assign at once, revealed together (see `GameState.fastAssign`). */
  fastAssign?: boolean;
}

/**
 * Builds a new game: shuffles both decks, deals the gods deck round-robin into
 * the oracles and draws the opening hand. The game starts in the POWER offer.
 */
export function createGame({ seed, catalog, decks, fastAssign }: NewGameOptions): GameState {
  let rng = seed | 0;
  const cards: Record<string, CardInstance> = {};
  const defs: CardCatalog = {};

  const defFor = (defId: string) => {
    const d = catalog[defId];
    if (!d) throw new Error(`Unknown card definition ${defId}`);
    defs[defId] = d;
    return d;
  };

  const makePlayer = (p: PlayerId): PlayerState => {
    const deck = decks[p];
    const pantheon = defFor(deck.pantheon);
    if (pantheon.kind !== 'pantheon') throw new Error(`${deck.pantheon} is not a pantheon card`);

    const instances = (defIds: string[], prefix: string) =>
      defIds.map((defId, i) => {
        defFor(defId);
        const id = `p${p}-${prefix}${i}`;
        cards[id] = { id, defId, owner: p, power: 0, tired: false, attachments: [] };
        return id;
      });

    const gods = shuffle(instances(deck.gods, 'g'), rng);
    rng = gods.state;
    const design = shuffle(instances(deck.design, 'd'), rng);
    rng = design.state;

    const oracles: Oracle[] = Array.from({ length: CONFIG.setup.oracleCount }, () => ({
      cards: [],
      revealed: false,
    }));
    gods.items.forEach((id, i) => oracles[i % oracles.length].cards.push(id));

    const pantheonId = `p${p}-pantheon`;
    cards[pantheonId] = { id: pantheonId, defId: deck.pantheon, owner: p, power: 0, tired: false, attachments: [] };

    const designDeck = design.items;
    const hand = designDeck.splice(0, CONFIG.setup.openingHandSize);

    return {
      pantheonCard: deck.pantheon,
      pantheonId,
      mythology: pantheon.mythology,
      reserve: pantheon.startingReserve,
      oracles,
      pantheon: [],
      battlefield: [],
      hand,
      designDeck,
      godsDiscard: [],
      designDiscard: [],
    };
  };

  const players: [PlayerState, PlayerState] = [makePlayer(0), makePlayer(1)];

  return {
    rng,
    defs,
    cards,
    players,
    turn: 0,
    active: 0,
    phase: 'offer',
    offers: [null, null],
    chooser: null,
    oracleStep: null,
    priority: 0,
    passes: 0,
    assigned: [],
    lastBattle: null,
    winner: null,
    log: [],
    logCards: [],
    used: {},
    modifiers: [],
    resolving: null,
    pending: null,
    nextId: 0,
    endOfTurnDestroy: [],
    afterBattleDestroy: [],
    cantAssign: [],
    battleMode: null,
    fought: [],
    rules: [],
    silenced: [],
    untargetable: [],
    readyFighters: [],
    gained: [],
    timingSwaps: [],
    borrowed: [],
    moveCount: 0,
    ...(fastAssign ? { fastAssign: true, assignDone: [] } : {}),
  };
}
