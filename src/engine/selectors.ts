import { CONFIG } from '../config';
import type { CardDef, CardInstance, CharacterDef, GameState, PlayerId } from './types';

export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);

export function card(state: GameState, id: string): CardInstance {
  const c = state.cards[id];
  if (!c) throw new Error(`Unknown card ${id}`);
  return c;
}

export function defOf(state: GameState, id: string): CardDef {
  return state.defs[card(state, id).defId];
}

export function characterDef(state: GameState, id: string): CharacterDef | null {
  const d = defOf(state, id);
  return d.kind === 'character' ? d : null;
}

export function hasTrait(state: GameState, id: string, trait: string): boolean {
  return defOf(state, id).traits.includes(trait);
}

/** Sum of a stat change from everything attached to the card. */
function attachmentBonus(state: GameState, id: string, stat: 'attack' | 'maxPower'): number {
  let total = 0;
  for (const a of card(state, id).attachments) {
    const d = defOf(state, a);
    if (d.kind === 'equipment') total += d[stat];
  }
  return total;
}

/** Current ATTACK, never below 0. */
export function attackOf(state: GameState, id: string): number {
  const d = characterDef(state, id);
  if (!d) return 0;
  return Math.max(0, d.attack + attachmentBonus(state, id, 'attack'));
}

/** Current MAX POWER, never below 0. */
export function maxPowerOf(state: GameState, id: string): number {
  const d = characterDef(state, id);
  if (!d) return 0;
  return Math.max(0, d.maxPower + attachmentBonus(state, id, 'maxPower'));
}

/** A character is foreign if its mythology differs from its owner's pantheon, or either is gray. */
export function isForeign(state: GameState, id: string): boolean {
  const c = card(state, id);
  const mine = state.players[c.owner].mythology;
  const theirs = defOf(state, id).mythology;
  return mine === 'gray' || theirs === 'gray' || mine !== theirs;
}

/** What one fighter adds to its army. */
export function fighterAttack(state: GameState, id: string): number {
  const c = card(state, id);
  if (c.power <= 0) return 0;
  const atk = attackOf(state, id);
  return c.tired ? Math.floor(atk / CONFIG.tiredAttackDivisor) : atk;
}

export function armyAttack(state: GameState, player: PlayerId): number {
  return state.players[player].battlefield.reduce((sum, id) => sum + fighterAttack(state, id), 0);
}

/** Players who must act now. */
export function actingPlayers(state: GameState): PlayerId[] {
  switch (state.phase) {
    case 'offer':
      return ([0, 1] as PlayerId[]).filter((p) => state.offers[p] === null);
    case 'chooseFirst':
      return state.chooser === null ? [] : [state.chooser];
    case 'oracle':
      return state.oracleStep ? [state.oracleStep.player] : [];
    case 'influence':
    case 'assignment':
    case 'confrontation':
      return [state.priority];
    case 'gameOver':
      return [];
  }
}
