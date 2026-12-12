import { abilityAt, other, type GameState, type Phase, type PlayerId } from '../../engine';

/**
 * Building game states for the test scenarios (and the dev hooks): plain characters with set numbers, put where a
 * test needs them, and a game moved straight to a phase. Pure: no store, no UI.
 */

export interface CharacterSpec {
  attack?: number;
  power?: number;
  tired?: boolean;
  /** A character with a printed ability to use (instead of a plain one). */
  ability?: boolean;
  /** Exactly this card (a def id), e.g. to make identical copies. */
  def?: string;
  /** Equipment / summons to put on it (def ids). */
  gear?: string[];
}

let made = 0;

/** A fresh plain character of the player's mythology (no abilities when there's one), with the numbers asked for. */
export function addCharacter(s: GameState, p: PlayerId, zone: 'pantheon' | 'battlefield', spec: CharacterSpec = {}): string {
  const chars = Object.values(s.defs).filter((d) => d.kind === 'character' && d.mythology === s.players[p].mythology && !d.token);
  const plain = chars.filter((d) => !d.statics?.length && !d.effects?.some(Boolean));
  const withAbility = chars.filter((d) => d.effects?.some(Boolean));
  const pool = spec.ability && withAbility.length > 0 ? withAbility : plain.length > 0 ? plain : chars;
  const def = (spec.def && s.defs[spec.def]) || pool[made % pool.length];
  const id = `test-${p}-${made++}`;
  s.cards[id] = { id, defId: def.id, owner: p, power: spec.power ?? 1, tired: spec.tired ?? false, attachments: [] };
  if (spec.attack !== undefined && def.kind === 'character') s.modifiers.push({ card: id, attack: spec.attack - def.attack, permanent: true });
  s.players[p][zone].push(id);
  for (const g of spec.gear ?? []) {
    const gid = `test-${p}-${made++}`;
    s.cards[gid] = { id: gid, defId: g, owner: p, power: 0, tired: false, attachments: [] };
    s.cards[id].attachments.push(gid);
  }
  return id;
}

/** Def ids of the player's mythology: characters (with an ability or plain), equipment, or summons. */
export function defsOf(s: GameState, p: PlayerId, kind: 'plain' | 'ability' | 'equipment' | 'summon'): string[] {
  const myth = s.players[p].mythology;
  return Object.values(s.defs)
    .filter((d) => d.mythology === myth && !d.token)
    .filter((d) =>
      kind === 'equipment' || kind === 'summon'
        ? d.kind === 'equipment' && !!d.summon === (kind === 'summon')
        : d.kind === 'character' && (kind === 'ability' ? !!d.effects?.some(Boolean) : !d.statics?.length && !d.effects?.some(Boolean)),
    )
    .map((d) => d.id);
}

/** A plain character of the player's mythology face-up on top of their oracle `n` (with this much POWER). */
export function addOracleCharacter(s: GameState, p: PlayerId, n: number, power = 1): string {
  const id = addCharacter(s, p, 'pantheon', { power });
  s.players[p].pantheon.pop();
  s.players[p].oracles[n].cards.unshift(id);
  s.players[p].oracles[n].revealed = true;
  return id;
}

/** A resource of the player's mythology (any, if they have none) face-up on top of their oracle `n`, with this much POWER. */
export function addOracleResource(s: GameState, p: PlayerId, n: number, power = 0): string {
  const defs = Object.values(s.defs).filter((d) => d.kind === 'resource');
  const def = defs.find((d) => d.mythology === s.players[p].mythology) ?? defs[0];
  const id = `oracle-res-${p}-${n}`;
  s.cards[id] = { id, defId: def.id, owner: p, power, tired: false, attachments: [] };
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

/** The battlefields filled with plain characters of these STRENGTH numbers, at the confrontation, the opponent already passed. */
export function battleState(game: GameState, me: PlayerId, mine: number[], theirs: number[]): GameState {
  const s = atPhase(game, 'confrontation', me);
  s.players[0].battlefield = [];
  s.players[1].battlefield = [];
  for (const attack of mine) addCharacter(s, me, 'battlefield', { attack });
  for (const attack of theirs) addCharacter(s, other(me), 'battlefield', { attack });
  s.passes = 1;
  return s;
}

/**
 * Resources for a player's pantheon: `battle` ones have a CONFRONTATION ability, the others don't. Their mythology's
 * first, any mythology's when it has none.
 */
export function resourceDefs(s: GameState, p: PlayerId, battle: boolean): string[] {
  const probe = (defId: string) => {
    const id = `probe-${defId}`;
    s.cards[id] = { id, defId, owner: p, power: 0, tired: false, attachments: [] };
    const has = (s.defs[defId].effects ?? []).some((_, i) => abilityAt(s, id, i)?.timing === 'confrontation');
    delete s.cards[id];
    return has === battle;
  };
  const all = Object.values(s.defs).filter((d) => d.kind === 'resource' && d.effects?.some(Boolean) && probe(d.id));
  const own = all.filter((d) => d.mythology === s.players[p].mythology);
  return (own.length > 0 ? own : all).map((d) => d.id);
}

/** A resource in the player's pantheon. */
export function addResource(s: GameState, p: PlayerId, defId: string): string {
  const id = `test-${p}-${made++}`;
  s.cards[id] = { id, defId, owner: p, power: 0, tired: false, attachments: [] };
  s.players[p].pantheon.push(id);
  return id;
}
