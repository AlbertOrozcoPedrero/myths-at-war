import { CONFIG } from '../config';
import { abilityAt, abilityIndexes, legalActions, locate, other, type Action, type GameState, type PlayerId } from '../engine';
import type { SceneId } from './scenes';

/**
 * Turns legal engine actions into what the board offers on each tap.
 * Nothing here knows about specific cards: everything comes from legalActions.
 */

/**
 * Actions you can take with a card on the board (meditate, assign, abilities…),
 * including the abilities of the equipment and summons it carries.
 * Equip is offered from the hand.
 */
/**
 * The legal actions for a state, worked out once: a state never changes (each action makes a new one), and the board
 * asks for them many times a render (each card's gear, uses and buttons) and on every move of a drag. Listing them
 * checks every action against the rules, so asking again each time made opening the fan and dragging slow.
 */
const legalCache = new WeakMap<GameState, Partial<Record<PlayerId, Action[]>>>();
export function legalFor(state: GameState, me: PlayerId): Action[] {
  let byPlayer = legalCache.get(state);
  if (!byPlayer) legalCache.set(state, (byPlayer = {}));
  return (byPlayer[me] ??= legalActions(state, me));
}

/** The abilities a player could use if it were their move now (nothing pending), during the phase. */
const couldCache = new WeakMap<GameState, Partial<Record<PlayerId, Action[]>>>();
function couldUse(state: GameState, p: PlayerId): Action[] {
  let byPlayer = couldCache.get(state);
  if (!byPlayer) couldCache.set(state, (byPlayer = {}));
  if (!byPlayer[p]) {
    const alternating = state.phase === 'influence' || state.phase === 'confrontation';
    const asIf = state.priority === p && !state.pending ? state : { ...state, priority: p, pending: null, resolving: null };
    byPlayer[p] = alternating ? (asIf === state ? legalFor(state, p) : legalActions(asIf, p)).filter((a) => a.type === 'useAbility') : [];
  }
  return byPlayer[p];
}

/**
 * Who has just passed in an alternating phase (Influence, Assignment, Confrontation), or null. Passes are
 * counted in a row and any action resets the count, so while it's 1 the passer is the player without
 * priority; one more pass ends the phase.
 */
export function passedPlayer(state: GameState): PlayerId | null {
  // Fast assign: whoever is done assigning (both done ends the phase).
  if (state.phase === 'assignment' && state.fastAssign) return state.assignDone?.length === 1 ? state.assignDone[0] : null;
  const alternating = state.phase === 'influence' || state.phase === 'assignment' || state.phase === 'confrontation';
  return alternating && state.passes > 0 ? other(state.priority) : null;
}

export function cardActions(state: GameState, me: PlayerId, cardId: string): Action[] {
  const own = new Set([cardId, ...(state.cards[cardId]?.attachments ?? [])]);
  return legalFor(state, me).filter((a) => 'card' in a && own.has(a.card) && a.type !== 'equip');
}

/** The equipment on a unit whose abilities you can use right now. */
export function usableGear(state: GameState, me: PlayerId, unitId: string): string[] {
  const gear = new Set(state.cards[unitId]?.attachments ?? []);
  return [...new Set(cardActions(state, me, unitId).filter((a) => 'card' in a && gear.has(a.card)).map((a) => (a as { card: string }).card))];
}

/** The card ids you may pick for the choice you're making now (empty if none). */
export function choiceOptions(state: GameState, me: PlayerId): Set<string> {
  return new Set(state.pending?.player === me ? (state.pending.options ?? []) : []);
}

/** The equipment and summons on a character that you may pick for the choice now. */
export function gearOptions(state: GameState, me: PlayerId, unitId: string): string[] {
  const options = choiceOptions(state, me);
  return (state.cards[unitId]?.attachments ?? []).filter((g) => options.has(g));
}

/** Whether the choice now is "pick several" (or "up to", which can be none): taps toggle, Done sends. */
export function isMultiPick(state: GameState): boolean {
  const p = state.pending;
  return !!p?.options && ((p.max ?? 1) > 1 || p.min === 0);
}

/** Options that aren't on the board (cards in your hand, discard piles, inside an oracle): picked from a list. */
export function offBoardOptions(state: GameState, me: PlayerId): string[] {
  return [...choiceOptions(state, me)].filter((id) => sceneOf(state, id) === null || isBuried(state, id));
}

/**
 * The choice now is only about cards in your hand (discard down to the limit, "discard a card"…): it's made in the
 * open hand (tap or drag the cards), not from a list.
 */
export function isHandPick(state: GameState, me: PlayerId): boolean {
  const ids = offBoardOptions(state, me);
  return ids.length > 0 && ids.length === choiceOptions(state, me).size && ids.every((id) => state.players[me].hand.includes(id));
}

/** A card inside an oracle that isn't its top card. */
function isBuried(state: GameState, id: string): boolean {
  const at = locate(state, id);
  return at.zone === 'oracle' && !at.top;
}

/** The scene where a card is shown (equipment shows on its carrier). */
export function sceneOf(state: GameState, id: string): SceneId | null {
  const at = locate(state, id);
  switch (at.zone) {
    case 'oracle':
      return 'oracles';
    case 'pantheon':
      return 'pantheon';
    case 'battlefield':
      return 'battle';
    case 'attached':
      return sceneOf(state, at.carrier);
    default:
      return null;
  }
}

/** Scenes holding cards you may pick now. */
export function choiceScenes(state: GameState, me: PlayerId): SceneId[] {
  const scenes: SceneId[] = [];
  for (const id of choiceOptions(state, me)) {
    const sc = sceneOf(state, id);
    if (sc && !scenes.includes(sc)) scenes.push(sc);
  }
  return scenes;
}

/** Whether a design card in your hand can be played right now. */
export function canPlay(state: GameState, me: PlayerId, handId: string): boolean {
  return legalFor(state, me).some((a) => a.type === 'playCard' && a.card === handId);
}

/** Cards a hand card can be played on right now. */
export function handTargets(state: GameState, me: PlayerId, handId: string): string[] {
  return legalFor(state, me)
    .filter((a): a is Extract<Action, { type: 'equip' }> => a.type === 'equip' && a.card === handId)
    .map((a) => a.target);
}

/** The move for tapping one of your oracles, if any. */
export function oracleAction(state: GameState, me: PlayerId, oracle: number): Action | null {
  return legalFor(state, me).find((a) => a.type === 'distribute' && a.oracle === oracle) ?? null;
}

/** Every card id that has something to do right now (to highlight it). */
export function activeCards(state: GameState, me: PlayerId, selectedHand: string | null): Set<string> {
  if (state.pending) {
    // Equipment and summons you may pick light up their character: tap it to fan them out and pick one.
    const ids = new Set(choiceOptions(state, me));
    for (const id of [...ids]) {
      const at = locate(state, id);
      if (at.zone === 'attached') ids.add(at.carrier);
    }
    return ids;
  }
  if (selectedHand) return new Set(handTargets(state, me, selectedHand));
  const ids = new Set<string>();
  for (const a of legalFor(state, me)) {
    // Every ready character can meditate (and be sent to battle), so that alone doesn't mark it: the gem means
    // "has an ability to use".
    if (!('card' in a) || a.type === 'equip' || a.type === 'playCard' || a.type === 'meditate' || a.type === 'assign') continue;
    const at = locate(state, a.card);
    ids.add(at.zone === 'attached' ? at.carrier : a.card);
  }
  return ids;
}

export interface MainButton {
  label: string;
  action: Action | null;
  /** Shown but does nothing (waiting for the opponent). */
  waiting?: boolean;
}

/** What the big button in the bottom bar does. */
export function mainButton(state: GameState, me: PlayerId, picked: string[] = []): MainButton {
  const legal = legalFor(state, me);
  if (state.pending) {
    if (state.pending.player !== me) return { label: 'Opponent…', action: null, waiting: true };
    if (isMultiPick(state)) {
      const { min = 1, max = 1 } = state.pending;
      if (picked.length >= min && picked.length <= max)
        return { label: picked.length ? `Done · ${picked.length}` : 'Done · none', action: { type: 'choose', player: me, cards: picked } };
    }
    const cancel = legal.find((a) => a.type === 'cancel');
    return cancel ? { label: 'Cancel', action: cancel } : { label: 'Choose', action: null, waiting: true };
  }
  const find = (t: Action['type']) => legal.find((a) => a.type === t) ?? null;
  switch (state.phase) {
    case 'oracle':
      return find('confirmDistribution') ? { label: 'Confirm', action: find('confirmDistribution') } : { label: 'Opponent…', action: null, waiting: true };
    case 'influence':
    case 'assignment':
    case 'confrontation':
      return find('pass') ? { label: 'Pass', action: find('pass') } : { label: 'Opponent…', action: null, waiting: true };
    default:
      return { label: '…', action: null, waiting: true };
  }
}

/** Short menu label for an action. */
export function actionLabel(action: Action, state?: GameState): string {
  switch (action.type) {
    case 'playCard': {
      const def = state?.defs[state.cards[action.card].defId];
      const text = def?.abilities?.[0]?.text;
      return text ? `Play · ${text}` : 'Play';
    }
    case 'useAbility': {
      const def = state?.defs[state.cards[action.card].defId];
      const text = def?.abilities?.[action.ability]?.text ?? `Ability ${action.ability + 1}`;
      return def && def.kind === 'equipment' ? `${def.name} · ${text}` : text;
    }
    case 'meditate':
      return `Meditate · tire, +${CONFIG.meditatePower} POWER`;
    case 'assign':
      return `Send to battle · pays ${CONFIG.assignmentCost} POWER`;
    case 'equip':
      return 'Equip';
    case 'discardOracle':
      return 'Discard (once a turn)';
    case 'distribute':
      return 'Add 1 POWER';
    default:
      return action.type;
  }
}

/**
 * A player's resources with a CONFRONTATION ability, shown on the Battlefield too so they can be used where the battle
 * is; only while that player has characters there (no presence, no part in the confrontation). Display only: for
 * every rule they're still in the pantheon (not fighters, no STRENGTH); see game-mechanics.md, section 6.
 */
export function battleResources(state: GameState, p: PlayerId): string[] {
  if (state.players[p].battlefield.length === 0) return [];
  return state.players[p].pantheon.filter((id) => {
    const def = state.defs[state.cards[id].defId];
    return def.kind === 'resource' && (def.effects ?? []).some((_, i) => abilityAt(state, id, i)?.timing === 'confrontation');
  });
}

/** One button a card shows: what it does now, or `action: null` when it can't be done now (shown greyed). */
export interface CardButton {
  kind: 'meditate' | 'use' | 'other';
  /** Its number among the card's Use buttons (1, 2…), when it has more than one. */
  useNo?: number;
  /** The ability it uses (for a Use button), so its label can be the same usable or not. */
  ability?: number;
  action: Action | null;
}

/**
 * Every button one of your cards shows, whether it can be used now or not (the user's rule, 2026-12-08: grey a
 * button out, never hide it; we may decide later to hide some). A character of yours in play always has Meditate;
 * every ability you use (INFLUENCE or CONFRONTATION) has a Use; equipment with none still shows one Use. `own` is
 * the card's legal actions now. An opponent's card shows only what's legal (nothing).
 */
export function cardButtons(state: GameState, me: PlayerId, card: string, own: Action[]): CardButton[] {
  const c = state.cards[card];
  const def = state.defs[c.defId];
  if (c.owner !== me) return own.map((a) => ({ kind: 'other', action: a }));
  const out: CardButton[] = [];
  const zone = locate(state, card).zone;
  if (def.kind === 'character' && (zone === 'pantheon' || zone === 'battlefield'))
    out.push({ kind: 'meditate', action: own.find((a) => a.type === 'meditate') ?? null });
  const used = (i: number) => {
    const t = abilityAt(state, card, i)?.timing;
    return t === 'influence' || t === 'confrontation';
  };
  const slots = abilityIndexes(state, card).filter((i) => used(i) || own.some((a) => a.type === 'useAbility' && a.ability === i));
  const uses: { ability?: number; action: Action | null }[] = slots.map((i) => ({ ability: i, action: own.find((a) => a.type === 'useAbility' && a.ability === i) ?? null }));
  if (uses.length === 0 && def.kind === 'equipment') uses.push({ action: null });
  uses.forEach((u, k) => out.push({ kind: 'use', useNo: uses.length > 1 ? k + 1 : undefined, ...u }));
  for (const a of own) if (a.type !== 'meditate' && a.type !== 'useAbility') out.push({ kind: 'other', action: a });
  return out;
}

/**
 * How many abilities you can still use now, by card: `own` counts each card's own (a piece of equipment's, a
 * character's), `unit` adds a character's equipment and summons to its own (what its gem counts on the board, the
 * fan closed). Meditate and sending to battle don't count (the user's call, 2026-12-08).
 */
export function usesLeft(state: GameState, me: PlayerId): { own: Map<string, number>; unit: Map<string, number> } {
  const own = new Map<string, number>();
  const unit = new Map<string, number>();
  const seen = new Set<string>();
  // Both players' cards, whoever is acting (the user, 2026-12-11: you need to see what the opponent can still do):
  // what each player could use if it were their move now.
  for (const a of [...couldUse(state, me), ...couldUse(state, other(me))]) {
    if (a.type !== 'useAbility') continue;
    const key = `${a.card}:${a.ability}`;
    if (seen.has(key)) continue;
    seen.add(key);
    own.set(a.card, (own.get(a.card) ?? 0) + 1);
    const at = locate(state, a.card);
    const holder = at.zone === 'attached' ? at.carrier : a.card;
    unit.set(holder, (unit.get(holder) ?? 0) + 1);
  }
  return { own, unit };
}
