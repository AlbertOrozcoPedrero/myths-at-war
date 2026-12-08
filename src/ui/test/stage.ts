import { other, type GameState, type Phase, type PlayerId } from '../../engine';

/**
 * Building game states for the test scenarios (and the dev hooks): plain characters with set numbers, put where a
 * test needs them, and a game moved straight to a phase. Pure: no store, no UI.
 */

export interface CharacterSpec {
  attack?: number;
  power?: number;
  tired?: boolean;
}

let made = 0;

/** A fresh plain character of the player's mythology (no abilities when there's one), with the numbers asked for. */
export function addCharacter(s: GameState, p: PlayerId, zone: 'pantheon' | 'battlefield', spec: CharacterSpec = {}): string {
  const chars = Object.values(s.defs).filter((d) => d.kind === 'character' && d.mythology === s.players[p].mythology && !d.token);
  const plain = chars.filter((d) => !d.statics?.length && !d.effects?.some(Boolean));
  const pool = plain.length > 0 ? plain : chars;
  const def = pool[made % pool.length];
  const id = `test-${p}-${made++}`;
  s.cards[id] = { id, defId: def.id, owner: p, power: spec.power ?? 1, tired: spec.tired ?? false, attachments: [] };
  if (spec.attack !== undefined && def.kind === 'character') s.modifiers.push({ card: id, attack: spec.attack - def.attack, permanent: true });
  s.players[p][zone].push(id);
  return id;
}

/** A plain character of the player's mythology face-up on top of their oracle `n` (with this much POWER). */
export function addOracleCharacter(s: GameState, p: PlayerId, n: number, power = 1): string {
  const id = addCharacter(s, p, 'pantheon', { power });
  s.players[p].pantheon.pop();
  s.players[p].oracles[n].cards.unshift(id);
  s.players[p].oracles[n].revealed = true;
  return id;
}

/** A copy of the game moved to `phase` on turn 1, `me` to act, nothing pending (an alternating phase starts unpassed). */
export function atPhase(game: GameState, phase: Phase, me: PlayerId): GameState {
  const s: GameState = JSON.parse(JSON.stringify(game));
  Object.assign(s, { phase, turn: 1, active: me, priority: me, passes: 0, offers: [0, 0], chooser: null, pending: null, resolving: null, battleMode: null, assigned: [] });
  s.oracleStep = phase === 'oracle' ? { player: me, movesLeft: 0, placed: s.players[me].oracles.map(() => 0), revealNext: s.players[me].oracles.length, afterReveal: [] } : null;
  return s;
}

/** The battlefields filled with plain characters of these ATTACK numbers, at the confrontation, the opponent already passed. */
export function battleState(game: GameState, me: PlayerId, mine: number[], theirs: number[]): GameState {
  const s = atPhase(game, 'confrontation', me);
  s.players[0].battlefield = [];
  s.players[1].battlefield = [];
  for (const attack of mine) addCharacter(s, me, 'battlefield', { attack });
  for (const attack of theirs) addCharacter(s, other(me), 'battlefield', { attack });
  s.passes = 1;
  return s;
}
