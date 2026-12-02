import { CONFIG } from '../config';
import { legalActions, type Action, type GameState, type PlayerId } from '../engine';

/**
 * Turns legal engine actions into what the board offers on each tap.
 * Nothing here knows about specific cards: everything comes from legalActions.
 */

/** Actions you can take with a card on the board (meditate, assign…). Equip is offered from the hand. */
export function cardActions(state: GameState, me: PlayerId, cardId: string): Action[] {
  return legalActions(state, me).filter((a) => 'card' in a && a.card === cardId && a.type !== 'equip');
}

/** Cards a hand card can be played on right now. */
export function handTargets(state: GameState, me: PlayerId, handId: string): string[] {
  return legalActions(state, me)
    .filter((a): a is Extract<Action, { type: 'equip' }> => a.type === 'equip' && a.card === handId)
    .map((a) => a.target);
}

/** The move for tapping one of your oracles, if any. */
export function oracleAction(state: GameState, me: PlayerId, oracle: number): Action | null {
  return legalActions(state, me).find((a) => a.type === 'distribute' && a.oracle === oracle) ?? null;
}

/** Every card id that has something to do right now (to highlight it). */
export function activeCards(state: GameState, me: PlayerId, selectedHand: string | null): Set<string> {
  if (selectedHand) return new Set(handTargets(state, me, selectedHand));
  const ids = new Set<string>();
  for (const a of legalActions(state, me)) if ('card' in a && a.type !== 'equip') ids.add(a.card);
  return ids;
}

export interface MainButton {
  label: string;
  action: Action | null;
  /** Shown but does nothing (waiting for the opponent). */
  waiting?: boolean;
}

/** What the big button in the bottom bar does. */
export function mainButton(state: GameState, me: PlayerId): MainButton {
  const legal = legalActions(state, me);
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
export function actionLabel(action: Action): string {
  switch (action.type) {
    case 'meditate':
      return `Meditate · tire, +${CONFIG.meditatePower} POWER`;
    case 'assign':
      return `Send to battle · pays ${CONFIG.assignmentCost} POWER`;
    case 'equip':
      return 'Equip';
    case 'distribute':
      return 'Add 1 POWER';
    default:
      return action.type;
  }
}
