import type { CardCatalog, CardDef, GameState, PlayerId } from '../engine';

/**
 * What one player is allowed to see of a game. The host phone holds the real
 * state; before sending it to the guest it replaces every card the guest
 * can't see with a "hidden card", and drops the RNG and secret choices.
 *
 * Hidden from a viewer: the other player's hand, both design decks, face-down
 * oracle cards (and cards under an oracle's top), the other player's secret
 * offer, and what the other player is choosing from.
 */

export const HIDDEN_ID = 'HIDDEN';

/** The stand-in for a card the viewer can't see. */
export const HIDDEN_DEF: CardDef = { id: HIDDEN_ID, name: 'Hidden card', kind: 'event', era: 1, mythology: 'gray', traits: [] };

/** A game state as sent over the network: card definitions from the shared catalog are left out. */
export interface GameView {
  state: Omit<GameState, 'defs'>;
  /** Definitions made during the game (tokens), not in the catalog. */
  extraDefs: CardCatalog;
}

/** Card ids a viewer can see the face of. */
function visibleCards(state: GameState, viewer: PlayerId): Set<string> {
  const seen = new Set<string>();
  const add = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const a of state.cards[id]?.attachments ?? []) add(a);
  };
  for (const [p, pl] of state.players.entries()) {
    add(pl.pantheonId);
    [...pl.pantheon, ...pl.battlefield, ...pl.godsDiscard, ...pl.designDiscard].forEach(add);
    for (const o of pl.oracles) if (o.revealed && o.cards[0]) add(o.cards[0]);
    if (p === viewer) pl.hand.forEach(add);
  }
  if (state.pending?.player === viewer) [...(state.pending.options ?? []), ...(state.pending.reveal ?? [])].forEach(add);
  return seen;
}

/** The game as `viewer` may see it. */
export function viewFor(state: GameState, viewer: PlayerId, catalog: CardCatalog): GameView {
  const seen = visibleCards(state, viewer);
  const cards: GameState['cards'] = {};
  for (const [id, c] of Object.entries(state.cards)) cards[id] = seen.has(id) ? c : { ...c, defId: HIDDEN_ID };

  const other = viewer === 0 ? 1 : 0;
  const offers = [...state.offers] as GameState['offers'];
  // The other player's offer stays secret until both have offered (0 = "has offered").
  if (state.phase === 'offer' && offers[other] !== null) offers[other] = 0;

  const pending =
    state.pending && state.pending.player !== viewer ? { ...state.pending, options: undefined, reveal: undefined } : state.pending;

  const extraDefs: CardCatalog = {};
  for (const [id, d] of Object.entries(state.defs)) if (!catalog[id]) extraDefs[id] = d;

  // Fast assign: the other player's picks stay secret until both have passed (the fighters then move out).
  const assigned =
    state.fastAssign && state.phase === 'assignment' ? state.assigned.filter((id) => state.players[viewer].pantheon.includes(id)) : state.assigned;

  // The take-back copy of the game holds both hands: it stays on the host (which checks every cancel).
  const resolving = state.resolving ? { ...state.resolving, undo: undefined, hidden: undefined } : state.resolving;
  const sent: Partial<GameState> = { ...state, cards, offers, pending, assigned, resolving, rng: 0 };
  delete sent.defs;
  return { state: sent as Omit<GameState, 'defs'>, extraDefs };
}

/** Rebuilds a playable state from a view, on the guest's phone. */
export function fromView(view: GameView, catalog: CardCatalog): GameState {
  return { ...view.state, defs: { ...catalog, ...view.extraDefs, [HIDDEN_ID]: HIDDEN_DEF } };
}
