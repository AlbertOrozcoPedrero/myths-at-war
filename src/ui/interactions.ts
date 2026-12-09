import { CONFIG } from '../config';
import { abilityAt, legalActions, locate, other, type Action, type CardDef, type GameState, type PlayerId } from '../engine';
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

/**
 * Who has just passed in an alternating phase (Influence, Assignment, Confrontation), or null. Passes are
 * counted in a row and any action resets the count, so while it's 1 the passer is the player without
 * priority; one more pass ends the phase.
 */
export function passedPlayer(state: GameState): PlayerId | null {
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

/** A card with an ability its player uses (INFLUENCE or CONFRONTATION), whether or not it can be used now. */
export function hasUseAbility(def: CardDef): boolean {
  return (def.effects ?? []).some((e) => !!e && (e.timing === 'influence' || e.timing === 'confrontation'));
}

/** The card ids you may pick for the choice you're making now (empty if none). */
export function choiceOptions(state: GameState, me: PlayerId): Set<string> {
  return new Set(state.pending?.player === me ? (state.pending.options ?? []) : []);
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
  if (state.pending) return choiceOptions(state, me);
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
 * every rule they're still in the pantheon (not fighters, no ATTACK); see game-mechanics.md, section 6.
 */
export function battleResources(state: GameState, p: PlayerId): string[] {
  if (state.players[p].battlefield.length === 0) return [];
  return state.players[p].pantheon.filter((id) => {
    const def = state.defs[state.cards[id].defId];
    return def.kind === 'resource' && (def.effects ?? []).some((_, i) => abilityAt(state, id, i)?.timing === 'confrontation');
  });
}
