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

/** Printed traits plus traits given by effects. */
export function traitsOf(state: GameState, id: string): string[] {
  const added = state.modifiers.filter((m) => m.card === id).flatMap((m) => m.addTraits ?? []);
  return [...defOf(state, id).traits, ...added];
}

export function hasTrait(state: GameState, id: string, trait: string): boolean {
  return traitsOf(state, id).includes(trait);
}

/** GOD or GODDESS. */
export function isGod(state: GameState, id: string): boolean {
  return hasTrait(state, id, 'GOD') || hasTrait(state, id, 'GODDESS');
}

/** Change from effects to a card's ATTACK or MAX POWER. */
function modifierBonus(state: GameState, id: string, stat: 'attack' | 'maxPower'): number {
  return state.modifiers.reduce((sum, m) => (m.card === id ? sum + (m[stat] ?? 0) : sum), 0);
}

/** Where a card is right now. */
export type Location =
  | { zone: 'pantheon' | 'battlefield' | 'hand' | 'designDeck' | 'godsDiscard' | 'designDiscard'; owner: PlayerId }
  | { zone: 'oracle'; owner: PlayerId; oracle: number; top: boolean }
  | { zone: 'attached'; owner: PlayerId; carrier: string }
  | { zone: 'pantheonCard'; owner: PlayerId }
  | { zone: 'none' };

export function locate(state: GameState, id: string): Location {
  for (const p of [0, 1] as PlayerId[]) {
    const pl = state.players[p];
    if (pl.pantheonId === id) return { zone: 'pantheonCard', owner: p };
    for (const z of ['pantheon', 'battlefield', 'hand', 'designDeck', 'godsDiscard', 'designDiscard'] as const)
      if (pl[z].includes(id)) return { zone: z, owner: p };
    for (let i = 0; i < pl.oracles.length; i++) {
      const at = pl.oracles[i].cards.indexOf(id);
      if (at >= 0) return { zone: 'oracle', owner: p, oracle: i, top: at === 0 };
    }
    for (const c of [...pl.pantheon, ...pl.battlefield])
      if (state.cards[c].attachments.includes(id)) return { zone: 'attached', owner: p, carrier: c };
  }
  return { zone: 'none' };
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
  return Math.max(0, d.attack + attachmentBonus(state, id, 'attack') + modifierBonus(state, id, 'attack'));
}

/** Current MAX POWER, never below 0. */
export function maxPowerOf(state: GameState, id: string): number {
  const d = characterDef(state, id);
  if (!d) return 0;
  return Math.max(0, d.maxPower + attachmentBonus(state, id, 'maxPower') + modifierBonus(state, id, 'maxPower'));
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
  if (state.pending) return [state.pending.player];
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
