import { CONFIG } from '../config';
import type { RuleSpec, StaticAbility } from './effects/types';
import type { ActiveRule, CardDef, CardInstance, CharacterDef, GameState, Mythology, PlayerId } from './types';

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

/** Lasting rules of a kind that are in force. */
export function rulesOf<K extends RuleSpec['kind']>(state: GameState, kind: K): (ActiveRule & { rule: Extract<RuleSpec, { kind: K }> })[] {
  return (state.rules ?? []).filter((r): r is ActiveRule & { rule: Extract<RuleSpec, { kind: K }> } => r.rule.kind === kind);
}

/** Whether a card's abilities are cancelled (by an effect, a named cancel, or Pulque on its carrier for printed ones). */
export function isSilenced(state: GameState, id: string): boolean {
  const name = defOf(state, id).name.toUpperCase();
  return (state.silenced ?? []).some((x) => (x.card === id && x.index === undefined) || (x.name !== undefined && x.name.toUpperCase() === name));
}

/** Whether one ability of a card is cancelled: the whole card, or just that ability (Wicker Man, Plague of Frogs). */
export function abilitySilenced(state: GameState, id: string, index: number): boolean {
  return isSilenced(state, id) || (state.silenced ?? []).some((x) => x.card === id && x.index === index);
}

/** Who holds the card right now (another player may control it). */
export function controllerOf(state: GameState, id: string): PlayerId {
  const loc = locate(state, id);
  return loc.zone === 'none' ? card(state, id).owner : loc.owner;
}

/** A static ability of a card in play, with its card and owner. */
export interface ActiveStatic {
  card: string;
  owner: PlayerId;
  ability: StaticAbility;
}

/** Every static ability working right now: cards in play, what they carry, and pantheon cards. */
export function activeStatics(state: GameState): ActiveStatic[] {
  const out: ActiveStatic[] = [];
  for (const p of [0, 1] as PlayerId[]) {
    const pl = state.players[p];
    const ids = [pl.pantheonId];
    for (const id of [...pl.pantheon, ...pl.battlefield]) ids.push(id, ...state.cards[id].attachments);
    for (const id of ids) {
      if (isSilenced(state, id)) continue;
      for (const ability of defOf(state, id).statics ?? []) out.push({ card: id, owner: p, ability });
    }
  }
  return out;
}

/** Whether a card has a static ability of this type (on itself). */
export function hasStatic(state: GameState, id: string, type: StaticAbility['type']): boolean {
  if (isSilenced(state, id)) return false;
  return (defOf(state, id).statics ?? []).some((a) => a.type === type);
}

/** Printed traits plus traits given by effects and by what it carries. */
export function traitsOf(state: GameState, id: string): string[] {
  const mods = state.modifiers.filter((m) => m.card === id);
  const added = mods.flatMap((m) => m.addTraits ?? []);
  const only = mods.filter((m) => m.onlyTraits).map((m) => m.onlyTraits!);
  const c = state.cards[id];
  const granted = (c?.attachments ?? []).flatMap((a) =>
    (defOf(state, a).statics ?? []).flatMap((s) => (s.type === 'grantTraits' ? s.traits : [])),
  );
  const printed = defOf(state, id).traits.filter((t) => only.every((keep) => keep.includes(t)));
  const removed = new Set(mods.flatMap((m) => m.removeTraits ?? []));
  return [...new Set([...printed, ...added, ...granted])].filter((t) => !removed.has(t));
}

export function hasTrait(state: GameState, id: string, trait: string): boolean {
  return traitsOf(state, id).includes(trait);
}

/** A card's mythology now (Transformation can change it until end of turn). */
export function mythologyOf(state: GameState, id: string): Mythology {
  const changed = state.modifiers.filter((m) => m.card === id && m.mythology).pop();
  if (changed?.mythology) return changed.mythology;
  // Holi: a player's characters in play belong to that player's mythology.
  for (const p of [0, 1] as PlayerId[]) {
    const pl = state.players[p];
    if (!pl.pantheon.includes(id) && !pl.battlefield.includes(id)) continue;
    if (!characterDef(state, id)) break;
    const holi = pl.pantheon.some((x) => !isSilenced(state, x) && (defOf(state, x).statics ?? []).some((a) => a.type === 'ownMythology'));
    if (holi) return pl.mythology;
    break;
  }
  return defOf(state, id).mythology;
}

/** GOD or GODDESS. */
export function isGod(state: GameState, id: string): boolean {
  return hasTrait(state, id, 'GOD') || hasTrait(state, id, 'GODDESS');
}

/** Change from effects and auras to a card's STRENGTH or MAX POWER. */
function modifierBonus(state: GameState, id: string, stat: 'attack' | 'maxPower'): number {
  const fromEffects = state.modifiers.reduce((sum, m) => (m.card === id ? sum + (m[stat] ?? 0) : sum), 0);
  return fromEffects + auraBonus(state, id, stat);
}

/** Bonus from your auras (Inari, The Order) to one of your characters in play. */
function auraBonus(state: GameState, id: string, stat: 'attack' | 'maxPower'): number {
  const holder = controllerOf(state, id);
  const pl = state.players[holder];
  if (!pl.pantheon.includes(id) && !pl.battlefield.includes(id)) return 0;
  let total = 0;
  for (const s of activeStatics(state)) {
    const a = s.ability;
    if (a.type !== 'aura' || s.owner !== holder || !a[stat]) continue;
    if (a.traits && !a.traits.some((t) => hasTrait(state, id, t))) continue;
    if (a.god && !isGod(state, id)) continue;
    if (a.carriesSummon && !card(state, id).attachments.some((x) => { const d = defOf(state, x); return d.kind === 'equipment' && !!d.summon; })) continue;
    total += a[stat]!;
  }
  // Garou: stronger while the starting player doesn't control it.
  if (stat === 'attack' && holder !== state.active)
    for (const st of defOf(state, id).statics ?? []) if (st.type === 'attackUnlessActive' && !isSilenced(state, id)) total += st.amount;
  return total;
}

/** Where a card is right now. */
export type Location =
  | { zone: 'pantheon' | 'battlefield' | 'hand' | 'designDeck' | 'godsDiscard' | 'designDiscard'; owner: PlayerId }
  | { zone: 'oracle'; owner: PlayerId; oracle: number; top: boolean }
  | { zone: 'attached'; owner: PlayerId; carrier: string }
  | { zone: 'pantheonCard'; owner: PlayerId }
  | { zone: 'exile'; owner: PlayerId }
  | { zone: 'news'; owner: PlayerId; oracle: number }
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
    if ((pl.exile ?? []).includes(id)) return { zone: 'exile', owner: p };
    for (let i = 0; i < pl.oracles.length; i++) if ((pl.oracles[i].news ?? []).includes(id)) return { zone: 'news', owner: p, oracle: i };
  }
  return { zone: 'none' };
}

/** Sum of a stat change from everything attached to the card. */
function attachmentBonus(state: GameState, id: string, stat: 'attack' | 'maxPower'): number {
  let total = 0;
  for (const a of card(state, id).attachments) {
    const d = defOf(state, a);
    if (d.kind === 'equipment') total += equipmentStat(state, a, stat);
  }
  return total;
}

/** An equipment's STRENGTH or MAX POWER, with changes made to it (Atlantis, Achilles' Heel). */
export function equipmentStat(state: GameState, id: string, stat: 'attack' | 'maxPower'): number {
  const d = defOf(state, id);
  if (d.kind !== 'equipment') return 0;
  return d[stat] + state.modifiers.reduce((sum, m) => (m.card === id ? sum + (m[stat] ?? 0) : sum), 0);
}

/** STRENGTH in battle: its own plus its equipment's, never below 0. */
export function attackOf(state: GameState, id: string): number {
  const d = characterDef(state, id);
  if (!d) return 0;
  if (hasStatic(state, id, 'aloneZeroAttack')) {
    const army = state.players[controllerOf(state, id)].battlefield;
    if (army.length === 1 && army[0] === id) return 0;
  }
  return Math.max(0, d.attack + attachmentBonus(state, id, 'attack') + modifierBonus(state, id, 'attack'));
}

/**
 * The character's own STRENGTH: printed plus effects (permanent or until end of turn), without its equipment and
 * summons. Every comparison and every "its STRENGTH" a card reads uses this (the user, 2026-12-11); the board shows
 * it on the card, with the equipment's sum on a blank card behind (`gearBonus`). Never below 0.
 */
export function ownAttack(state: GameState, id: string): number {
  const d = characterDef(state, id);
  if (!d) return 0;
  const gone = lastKnownOf(state, id);
  if (gone) return gone.attack;
  return Math.max(0, d.attack + modifierBonus(state, id, 'attack'));
}

/** The character's own MAX POWER: printed plus effects, without its equipment and summons (see `ownAttack`). */
export function ownMaxPower(state: GameState, id: string): number {
  const d = characterDef(state, id);
  if (!d) return 0;
  const gone = lastKnownOf(state, id);
  if (gone) return gone.maxPower;
  return Math.max(0, d.maxPower + modifierBonus(state, id, 'maxPower'));
}

/** The numbers a character had when it was destroyed this turn, if it's out of play now. */
function lastKnownOf(state: GameState, id: string) {
  const k = state.lastKnown?.[id];
  if (!k) return undefined;
  const zone = locate(state, id).zone;
  return zone === 'pantheon' || zone === 'battlefield' ? undefined : k;
}

/** What a character's equipment and summons add together (the + and − on the blank card behind it on the board). */
export function gearBonus(state: GameState, id: string): { attack: number; maxPower: number } {
  return { attack: attachmentBonus(state, id, 'attack'), maxPower: attachmentBonus(state, id, 'maxPower') };
}

/** MAX POWER before the floor at 0 (used to check equipping). */
function rawMaxPower(state: GameState, id: string): number {
  const d = characterDef(state, id);
  if (!d) return 0;
  return d.maxPower + attachmentBonus(state, id, 'maxPower') + modifierBonus(state, id, 'maxPower');
}

/** MAX POWER for the POWER cap and equipping: its own plus its equipment's, never below 0. */
export function maxPowerOf(state: GameState, id: string): number {
  return Math.max(0, rawMaxPower(state, id));
}

const sameName = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

/** What a card costs right now, after "costs X less for …" discounts. `carrier` is who would carry an equipment. */
export function costOf(state: GameState, id: string, carrier?: string): number {
  const d = defOf(state, id);
  if (!('cost' in d)) return 0;
  const disc = d.discount;
  let applies = false;
  if (!disc) applies = false;
  else if (d.kind === 'equipment') {
    if (carrier) applies = (!!disc.name && sameName(defOf(state, carrier).name, disc.name)) || (!!disc.trait && hasTrait(state, carrier, disc.trait));
  } else if (disc.name) {
    applies = sameName(state.defs[state.players[card(state, id).owner].pantheonCard].name, disc.name);
  }
  let cost = applies && disc ? d.cost - disc.amount : d.cost;
  cost += state.modifiers.reduce((sum, m) => (m.card === id ? sum + (m.cost ?? 0) : sum), 0);
  // Cerberus's Watch: a NEWS on its oracle makes it cost more.
  const where = locate(state, id);
  if (where.zone === 'oracle') for (const st of newsStatics(state, where.owner, where.oracle)) if (st.type === 'oracleCost') cost += st.amount;
  // Discounts from the owner's statics (Underworld for DEMONs, Market of Thebes for weapons).
  const owner = controllerOf(state, id);
  if (d.kind === 'equipment') for (const r of rulesOf(state, 'nextEquipDiscount')) if (r.owner === owner) cost -= r.rule.amount;
  // Nidavellir: every weapon and armour equipped this turn.
  if (d.kind === 'equipment')
    for (const r of rulesOf(state, 'equipDiscount')) if (r.owner === owner && r.rule.traits.some((t) => d.traits.includes(t))) cost -= r.rule.amount;
  for (const s of activeStatics(state)) {
    if (s.owner !== owner) continue;
    const a = s.ability;
    if (a.type === 'costDiscount' && d.kind === 'character' && a.traits.some((t) => d.traits.includes(t))) cost -= a.amount;
    if (a.type === 'weaponDiscount' && d.kind === 'equipment' && d.slot === 'weapon') cost -= a.amount;
  }
  return Math.max(0, cost);
}

/** Why an equipment can't go on this character right now (null if it can). Zones are checked by the caller. */
export function equipProblem(state: GameState, equipment: string, target: string, ignoreCost = false): string | null {
  const eq = defOf(state, equipment);
  if (eq.kind !== 'equipment') return 'Not equipment';
  if (!characterDef(state, target)) return 'Only characters carry equipment';
  if (eq.summon && !hasTrait(state, target, 'SUMMONER')) return 'Only SUMMONERs carry summons';
  if (eq.godsOnly && !isGod(state, target)) return 'Gods only';
  for (const st of eq.statics ?? []) {
    if (st.type !== 'equipRestriction') continue;
    if (st.mortal && isGod(state, target)) return 'Mortals only';
    if (st.traits && !st.traits.some((t) => hasTrait(state, target, t))) return `Only for ${st.traits.join(' or ')}`;
  }
  if (eq.slot === 'weapon' && hasStatic(state, target, 'noWeapons')) return "Can't carry weapons";
  // MAX POWER can't go below 0 (Howard counts as having more for summons).
  const capacity = eq.summon
    ? (defOf(state, target).statics ?? []).reduce((sum, s) => (s.type === 'summonCapacity' ? sum + s.amount : sum), 0)
    : 0;
  if (eq.maxPower < 0 && rawMaxPower(state, target) + capacity + eq.maxPower < 0) return 'MAX POWER would go below 0';
  if (eq.slot !== 'other') {
    const carried = card(state, target).attachments.filter((a) => {
      const d = defOf(state, a);
      return a !== equipment && d.kind === 'equipment' && d.slot === eq.slot;
    }).length;
    if (carried >= slotsFor(state, target, eq.slot)) return `Already carries a ${eq.slot}`;
  }
  if (!ignoreCost && card(state, target).power < costOf(state, equipment, target)) return 'Not enough POWER on the character';
  return null;
}

/** How many weapons (or armors) a character can carry: 1, more with Artemis, Shiva, Kali. */
export function slotsFor(state: GameState, id: string, slot: 'weapon' | 'armor' | 'other'): number {
  if (slot === 'other') return Infinity;
  if (slot === 'armor' || isSilenced(state, id)) return 1;
  return Math.max(1, ...(defOf(state, id).statics ?? []).map((s) => (s.type === 'weaponSlots' ? s.amount : 1)));
}

/** Static abilities of the NEWS cards lying on an oracle. */
export function newsStatics(state: GameState, player: PlayerId, oracle: number): StaticAbility[] {
  const news = state.players[player].oracles[oracle]?.news ?? [];
  return news.filter((id) => !isSilenced(state, id)).flatMap((id) => defOf(state, id).statics ?? []);
}

/** The reserve that wins GOD OF GODS (Tactical Advantage raises it). */
export const winPower = (state: GameState) => CONFIG.winPower + (state.winPowerBonus ?? 0);

/** A player's hand limit (Prajapati raises it). */
export function handLimitOf(state: GameState, player: PlayerId): number {
  return activeStatics(state).reduce<number>((n, s) => (s.owner === player && s.ability.type === 'handLimit' ? n + s.ability.amount : n), CONFIG.handLimit);
}

/** Adds POWER to a player's reserve unless a static forbids it (The Order). */
export function gainReserve(state: GameState, player: PlayerId, amount: number) {
  if (amount <= 0) return;
  if (activeStatics(state).some((s) => s.owner === player && s.ability.type === 'noReserveGain')) return;
  if (state.phase === 'influence' && rulesOf(state, 'noReserveGain').length > 0) return; // Eye of the Sun
  state.players[player].reserve += capGain(state, amount);
}

/** Gathered Shadows: every POWER gain is at most 1. */
export function capGain(state: GameState, amount: number): number {
  const caps = rulesOf(state, 'gainCap');
  return caps.length ? Math.min(amount, ...caps.map((r) => r.rule.amount)) : amount;
}

/** Distribution moves for a player this turn, after statics (Imsety, Hapy). */
export function movesWithStatics(state: GameState, player: PlayerId, base: number): number {
  let moves = base;
  for (const s of activeStatics(state)) {
    if (s.ability.type !== 'moves') continue;
    if (s.ability.who === 'all' || s.owner === player) moves += s.ability.amount;
  }
  moves += state.extraMoves?.[player] ?? 0;
  for (const r of rulesOf(state, 'moves')) if (r.owner === player) moves += r.rule.amount;
  return Math.max(0, moves);
}

/** A character is foreign if its mythology differs from its owner's pantheon, or either is gray. */
export function isForeign(state: GameState, id: string): boolean {
  const mine = state.players[controllerOf(state, id)].mythology;
  const theirs = mythologyOf(state, id);
  return mine === 'gray' || theirs === 'gray' || mine !== theirs;
}

/** What one fighter adds to its army. */
export function fighterAttack(state: GameState, id: string): number {
  const c = card(state, id);
  if ((state.noAttack ?? []).includes(id)) return 0; // Oisin's Curse
  if (c.power <= 0 && !(state.drainedFighters ?? []).includes(id)) return 0; // Adlivun lets a drained fighter count
  const atk = attackOf(state, id);
  const tired = c.tired && !(state.readyFighters ?? []).includes(id); // Volgdanu
  return tired ? Math.floor(atk / CONFIG.tiredAttackDivisor) : atk;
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
    case 'assignment':
      // Fast assign: both at once, until each has passed.
      if (state.fastAssign) return ([0, 1] as PlayerId[]).filter((p) => !(state.assignDone ?? []).includes(p));
      return [state.priority];
    case 'influence':
    case 'confrontation':
      return [state.priority];
    case 'gameOver':
      return [];
  }
}
