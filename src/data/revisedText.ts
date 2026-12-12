/**
 * Revised card text: each ability's words written from its data (the effect language), so the same effect is
 * always worded the same way. Only the most common pieces have a phrase so far; an ability using anything
 * else gives null and the card keeps its printed (legacy) text for it.
 *
 * Markup in the returned text, drawn by the card view:
 * - `[[Expulse]]`: a keyword, shown as a chip;
 * - `{T}`: the tire icon (a leaning card), for "tire this card" costs.
 *
 * Conventions (agreed with the user, 2026-12-11): "target" = you choose it, "each" = all of them; "friendly" /
 * "enemy"; no zone means in play; tiring only picks ready cards and readying only tired ones, so neither is written.
 */
import type { AbilityDef, Amount, CardFilter, Condition, Cost, Effect, StaticAbility, Target } from '../engine/effects/types';
import type { CardDef } from '../engine/types';

/** An ability or filter the writer has no phrase for yet. */
class NoPhrase extends Error {}
const no = (what: string): never => {
  throw new NoPhrase(what);
};

/** NIFLHEIM → Niflheim, RUDRA'S ATTACK → Rudra's Attack. */
export function titleCase(name: string): string {
  return name.toLowerCase().replace(/(^|[\s(])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

const MYTH: Record<string, string> = {
  norse: 'Norse', japanese: 'Japanese', greek: 'Greek', egyptian: 'Egyptian', aztec: 'Aztec', cthulhu: 'Cthulhu',
  celtic: 'Celtic', hindu: 'Hindu', sumerian: 'Sumerian', native: 'Native', voodoo: 'Voodoo',
};

/** What the writer knows while writing one ability. */
interface Scope {
  def: CardDef;
  timing: AbilityDef['timing'];
  /** Cards chosen earlier, by name: later steps call them "it". */
  vars: Set<string>;
  /** Written inside "Each player…": "friendly" means theirs. */
  eachPlayer?: boolean;
}

const plural = (noun: string) => (/(equipment|s)$/.test(noun) ? noun : noun.endsWith('y') ? `${noun.slice(0, -1)}ies` : `${noun}s`);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const article = (word: string) => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);

/** The zone phrase for a filter, or '' when it's the default (in play). */
function zonePhrase(f: CardFilter, scope: Scope, skip: string[] = []): string {
  const zones = f.zones ?? (scope.timing === 'confrontation' ? ['battlefield'] : ['pantheon', 'battlefield']);
  const key = [...zones].sort().join('+');
  if (skip.includes(key)) return '';
  // Resources are always in a pantheon.
  if (key === 'pantheon' && (f.kinds ?? []).join() === 'resource') return '';
  const yours = f.who === 'you';
  switch (key) {
    case 'battlefield+pantheon':
      return '';
    case 'battlefield':
      return 'on the battlefield';
    case 'pantheon':
      return yours ? 'in your pantheon' : f.who === 'enemy' ? 'in the enemy pantheon' : 'in a pantheon';
    case 'discard':
      return yours ? 'from your discard pile' : 'from a discard pile';
    case 'designDiscard':
      return yours ? 'from your design discard pile' : 'from a design discard pile';
    case 'hand':
      return 'from your hand';
    case 'oracle':
      return yours ? 'in your oracles' : 'in an oracle';
    default:
      return no(`zones ${key}`);
  }
}

/** The noun for a filter's kind of card: character, God, weapon, summon… */
function nounOf(f: CardFilter): string {
  if (f.name) return titleCase(f.name);
  const kinds = f.kinds ?? ['character'];
  if (kinds.length > 1) return 'card';
  switch (kinds[0]) {
    case 'character':
      if (f.traits?.length) return f.traits.join(' or ');
      if (f.god) return 'God';
      if (f.mortal) return 'mortal';
      return 'character';
    case 'equipment':
      if (f.summon || f.slot === 'summon') return 'summon';
      if (f.slot === 'weapon') return 'weapon';
      if (f.slot === 'armor') return 'armour';
      return 'equipment';
    case 'resource':
      return 'resource';
    case 'action':
      return 'design card';
    case 'event':
      return 'event';
    default:
      return no(`kind ${kinds[0]}`);
  }
}

/** Filter fields the writer understands (anything else: no phrase). */
const KNOWN = new Set([
  'who', 'zones', 'kinds', 'traits', 'god', 'mortal', 'tired', 'name', 'slot', 'summon', 'mythology', 'minCounters', 'drained',
  'maxCost', 'minPower', 'hasAbility', 'freeSlot', 'not',
]);

/** "friendly tired Norse WARRIOR with 2 or more voodoo counters", without "target". */
function describe(f: CardFilter, scope: Scope, opts: { plural?: boolean; skipZones?: string[] } = {}): string {
  for (const k of Object.keys(f)) if (!KNOWN.has(k)) no(`filter ${k}`);
  if (f.not && f.not.some((n) => n !== 'self')) no('filter not');
  const adj: string[] = [];
  if (f.not?.includes('self')) adj.push('other');
  if (f.who === 'you') adj.push(scope.eachPlayer ? 'their' : 'friendly');
  if (f.who === 'enemy') adj.push('enemy');
  if (f.tired === true) adj.push('tired');
  if (f.tired === false) adj.push('ready');
  if (f.drained) adj.push('drained');
  if (f.mythology) adj.push(MYTH[f.mythology] ?? titleCase(f.mythology));
  let noun = nounOf(f);
  if (noun !== 'mortal' && f.mortal && !(f.kinds && f.kinds[0] !== 'character')) adj.push('mortal');
  if (f.god && noun !== 'God') adj.push('God');
  if (opts.plural) noun = plural(noun);
  const tail: string[] = [];
  if (f.minCounters) tail.push(`with ${f.minCounters} or more voodoo counters`);
  if (f.maxCost !== undefined) tail.push(`with cost ${amountText(f.maxCost)} or less`);
  if (f.minPower) tail.push(f.minPower === 1 ? 'with POWER' : `with ${f.minPower} or more POWER`);
  if (f.freeSlot) tail.push(`without ${f.freeSlot === 'armor' ? 'armour' : f.freeSlot === 'weapon' ? 'a weapon' : 'that equipment'}`);
  const zone = zonePhrase(f, scope, opts.skipZones);
  return [...adj, noun, ...tail, zone].filter(Boolean).join(' ');
}

function amountText(a: Amount): string {
  if (typeof a === 'number') return String(a);
  if ('countVar' in a || 'number' in a) return 'X';
  return no('amount');
}

/** How a target is named: "target friendly character", "each enemy God", "it", "Thor", "this character". */
function targetText(t: Target, scope: Scope, opts: { skipZones?: string[] } = {}): string {
  if ('ref' in t) {
    if (t.ref === 'self') return titleCase(scope.def.name);
    if (t.ref === 'carrier') return 'this character';
    if (t.ref === 'payer') return 'your character';
    if (t.ref === 'yourPantheon') return 'your pantheon';
    return 'the enemy pantheon';
  }
  if ('var' in t) return scope.vars.has(`${t.var}+`) ? 'them' : 'it';
  if ('all' in t) return `each ${describe(t.all, scope, opts)}`;
  const min = t.min ?? 1;
  const max = t.max ?? 1;
  if (t.as) scope.vars.add(max > 1 ? `${t.as}+` : t.as);
  let text: string;
  if (max === 1 && min === 1) text = `target ${describe(t.choose, scope, opts)}`;
  else if (min === 0 && max === 1) text = `up to one target ${describe(t.choose, scope, opts)}`;
  else if (min === max) text = `${max} target ${describe(t.choose, scope, { ...opts, plural: true })}`;
  else if (max >= 9) text = `X target ${describe(t.choose, scope, { ...opts, plural: true })}`;
  else text = `up to ${max} target ${describe(t.choose, scope, { ...opts, plural: true })}`;
  if (t.by === 'opponent') text += ' chosen by your opponent';
  return text;
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const cardCount = (n: string) => (n === '1' ? 'a card' : `${n} cards`);

/** Effects that move characters from the battlefield back home: Expulse. */
const isExpulse = (t: Target, scope: Scope) => {
  if ('choose' in t || 'all' in t) {
    const f = 'choose' in t ? t.choose : t.all;
    return (f.zones ?? (scope.timing === 'confrontation' ? ['battlefield'] : [])).join() === 'battlefield';
  }
  return false;
};
/** Effects that move characters from a pantheon to the battlefield: Reinforce. */
const isReinforce = (t: Target) => {
  if ('choose' in t || 'all' in t) {
    const f = 'choose' in t ? t.choose : t.all;
    return (f.zones ?? ['pantheon']).join() === 'pantheon';
  }
  return 'ref' in t && t.ref === 'self';
};

function costText(c: Cost, scope: Scope): string {
  switch (c.type) {
    case 'tire':
      return 'ref' in c.target && c.target.ref === 'self' ? '{T}' : `Tire ${targetText(c.target, scope)}`;
    case 'removePower':
      return `Remove ${amountText(c.amount)} POWER from ${targetText(c.target, scope)}`;
    case 'reserve':
      return `Remove ${c.amount} POWER from your reserve`;
    case 'destroy':
      return `Destroy ${targetText(c.target, scope)}`;
    case 'discard':
      return 'Discard a card';
    case 'drain':
      return `Drain ${targetText(c.target, scope)}`;
    case 'select':
      return `Choose ${targetText(c.target, scope)}`;
    case 'moveToPantheon':
      return `[[Expulse]] ${targetText(c.target, scope, { skipZones: ['battlefield'] })}`;
    default:
      return no(`cost ${c.type}`);
  }
}

const BATTLE: Record<string, string> = {
  normal: 'this battle resolves as in the rulebook',
  destroyUpToMargin: 'instead of the normal loss, the battle winner destroys an enemy character with MAX POWER up to the margin',
  winnerGainsMargin: 'instead of the normal loss, the battle winner gains POWER equal to the margin',
  stealResource: 'instead of the normal loss, the battle winner takes control of an enemy resource with cost up to the margin',
  controlEnemy: 'instead of the normal loss, the battle winner permanently takes control of an enemy character with MAX POWER up to half the margin',
  silencePantheon: "instead of the normal loss, the battle winner permanently removes the ability of the loser's pantheon",
};

const MARK: Record<string, (who: string) => string> = {
  drainedFighter: (w) => `${w}'s STRENGTH counts even while drained`,
  noAttack: (w) => `${w}'s STRENGTH doesn't count in this battle`,
  noReady: (w) => `${w} doesn't ready at the next reorganization`,
  cantReady: (w) => `${w} can't be readied until the next turn's reorganization`,
  stayOnBattlefield: (w) => `${w} stays on the battlefield until the next confrontation`,
};

function conditionText(c: Condition, scope: Scope): string {
  if ('wonBattle' in c) return 'if you win the battle';
  if ('card' in c) {
    const who = targetText(c.card, scope);
    const keys = Object.keys(c.filter);
    if (keys.length === 1 && c.filter.zones?.length === 1) return `if ${who} is ${zonePhrase({ who: 'you', ...c.filter }, scope)}`;
  }
  return no('condition');
}

function effectText(e: Effect, scope: Scope): string {
  switch (e.type) {
    case 'modify': {
      if (e.clearTraitsExcept || e.untilYourNextInfluence) no('modify extra');
      const parts: string[] = [];
      if (e.attack !== undefined) parts.push(typeof e.attack === 'number' ? `${signed(e.attack)} STRENGTH` : no('modify amount'));
      if (e.maxPower !== undefined) parts.push(typeof e.maxPower === 'number' ? `${signed(e.maxPower)} MAX POWER` : no('modify amount'));
      if (e.addTraits?.length) parts.push(`the trait${e.addTraits.length > 1 ? 's' : ''} ${e.addTraits.join(' and ')}`);
      if (parts.length === 0) no('empty modify');
      return `${e.permanent ? 'permanently give' : 'give'} ${parts.join(' and ')} to ${targetText(e.target, scope)}`;
    }
    case 'addPower':
      return `add ${amountText(e.amount)} POWER to ${targetText(e.target, scope)}`;
    case 'removePower':
      return `remove ${amountText(e.amount)} POWER from ${targetText(e.target, scope)}`;
    case 'tire':
      return `tire ${targetText(e.target, scope)}`;
    case 'ready':
      if (e.resetUses) no('ready resetUses');
      return `ready ${targetText(e.target, scope)}`;
    case 'destroy':
      return `destroy ${targetText(e.target, scope)}`;
    case 'drain':
      return `drain ${targetText(e.target, scope)}`;
    case 'gainReserve':
    case 'loseReserve': {
      const n = amountText(e.amount);
      const verb = e.type === 'gainReserve' ? 'gain' : 'lose';
      if (e.player === 'you') return `${verb} ${n} POWER`;
      if (e.player === 'opponent') return `your opponent ${verb}s ${n} POWER`;
      return `each player ${verb}s ${n} POWER`;
    }
    case 'draw': {
      const n = amountText(e.amount);
      if (!e.player || e.player === 'you') return `draw ${cardCount(n)}`;
      if (e.player === 'opponent') return `your opponent draws ${cardCount(n)}`;
      return `each player draws ${cardCount(n)}`;
    }
    case 'moveToPantheon':
      if (e.payCost) no('moveToPantheon payCost');
      if (isExpulse(e.target, scope)) return `[[Expulse]] ${targetText(e.target, scope, { skipZones: ['battlefield'] })}`;
      return `move ${targetText(e.target, scope)} to ${'ref' in e.target ? 'its' : 'your'} pantheon`;
    case 'moveToBattlefield':
      if (e.fightsAsReady || !isReinforce(e.target)) no('moveToBattlefield');
      return `[[Reinforce]] ${targetText(e.target, scope, { skipZones: ['pantheon'] })}`;
    case 'choice': {
      const branches = e.branches.map((b) => effectsText(b, scope));
      return `${e.by === 'opponent' ? 'your opponent chooses one' : 'choose one'}: ${branches.join('; or ')}`;
    }
    case 'if': {
      const then = effectsText(e.then, scope);
      const otherwise = e.else ? `; otherwise ${effectsText(e.else, scope)}` : '';
      return `${conditionText(e.test, scope)}, ${then}${otherwise}`;
    }
    case 'eachPlayer':
      return `each player: ${effectsText(e.effects, { ...scope, eachPlayer: true })}`;
    case 'createCharacter': {
      if (e.destroyAfterBattle || e.as) no('createCharacter extra');
      const t = e.token;
      const n = e.count === undefined ? 1 : typeof e.count === 'number' ? e.count : no('createCharacter count');
      const stats = [...(t.traits ?? []), `${t.attack} STRENGTH`, `${t.power} POWER`, `${t.maxPower} MAX POWER`].join(', ');
      const name = titleCase(t.name);
      const where = e.onBattlefield ? 'on the battlefield' : 'in your pantheon';
      const end = e.destroyAtEndOfTurn ? '; destroy it at the end of the turn' : '';
      return `create ${n === 1 ? article(name) : `${n} ${plural(name)}`} (${stats}) ${where}${end}`;
    }
    case 'createEquipment': {
      const t = e.token;
      const stats = [t.attack ? `${signed(t.attack)} STRENGTH` : '', t.maxPower ? `${signed(t.maxPower)} MAX POWER` : ''].filter(Boolean).join(', ');
      return `create ${article(titleCase(t.name))}${stats ? ` (${stats})` : ''} on ${targetText(e.target, scope)}`;
    }
    case 'silence': {
      const who = targetText(e.target, scope);
      if (e.duration === 'permanent') return e.oneAbility ? `permanently remove an ability of ${who}` : `permanently remove the abilities of ${who}`;
      if (e.duration !== 'turn') no('silence duration');
      return e.oneAbility ? `cancel an ability of ${who}` : `cancel the abilities of ${who}`;
    }
    case 'copyAbility':
      return `${targetText(e.to, scope)} copies an ability of ${targetText(e.from, scope)}`;
    case 'borrowAbility': {
      const kind = e.timing ? `a ${e.timing.toUpperCase()} ability` : 'an ability';
      const own = e.ownUse ? '; it counts as that card using it' : '; that card pays its cost';
      return `use ${kind} of ${targetText(e.from, scope)} as if it were yours${own}`;
    }
    case 'swapTiming':
      return `${targetText(e.target, scope)}'s INFLUENCE ability is a CONFRONTATION ability this turn`;
    case 'takeControl': {
      const who = targetText(e.target, scope);
      if (e.until === 'nextMove') return `take control of ${who} until your next action`;
      if (e.until === 'confrontation') return `take control of ${who} until the end of the confrontation`;
      return `take control of ${who}`;
    }
    case 'battleMode':
      return BATTLE[e.mode] ?? no(`battleMode ${e.mode}`);
    case 'mark':
      return MARK[e.as](targetText(e.target, scope));
    case 'putIntoPlay':
      return 'put this card into play permanently in your pantheon';
    case 'distribute': {
      if (!('choose' in e.target)) no('distribute target');
      const f = (e.target as { choose: CardFilter }).choose;
      const among = describe(f, scope, { plural: true });
      return e.remove ? `remove ${amountText(e.amount)} POWER split among ${among}` : `split ${amountText(e.amount)} POWER among ${among}`;
    }
    case 'newOracle':
      if (e.each) no('newOracle each');
      return `make a new oracle with ${targetText(e.from, scope)}`;
    case 'clearAttackChanges': {
      const what = e.which === 'bonuses' ? 'bonus' : e.which === 'penalties' ? 'penalty' : 'change';
      return `remove every STRENGTH ${what} from ${targetText(e.target, scope)}`;
    }
    case 'peekOracle': {
      if (!('choose' in e.target)) no('peekOracle target');
      const f = (e.target as { choose: CardFilter }).choose;
      const whose = f.who === 'you' ? 'friendly ' : f.who === 'enemy' ? 'enemy ' : '';
      const after: string[] = [];
      if (e.discardEvent === 'must') after.push("if it's an event, discard it");
      if (e.discardEvent === 'may') after.push("if it's an event, you may discard it");
      if (e.resolveEventAsYours) after.push("if it's an event, you may resolve it as yours");
      if (e.mayBottom) after.push('you may put it at the bottom');
      return [`look at the top card of target ${whose}oracle`, ...after].join('; ');
    }
    case 'exile':
      return `move ${targetText(e.target, scope)} to ${e.to === 'you' ? 'your' : "its owner's"} exile`;
    case 'voodoo': {
      const n = amountText(e.amount);
      return `put ${n === '1' ? 'a voodoo counter' : `${n} voodoo counters`} on ${targetText(e.target, scope)}`;
    }
    case 'fillPower':
      return `give ${targetText(e.target, scope)} POWER up to its MAX POWER`;
    default:
      return no(`effect ${e.type}`);
  }
}

function effectsText(effects: Effect[], scope: Scope): string {
  return effects.map((e) => effectText(e, scope)).join('; ');
}

/** Always-on abilities with a phrase. */
function staticText(st: StaticAbility): string {
  if (st.type === 'grantTraits') return `This character has the trait${st.traits.length > 1 ? 's' : ''} ${st.traits.join(', ')}.`;
  return no(`static ${st.type}`);
}

/** One ability's revised text (no timing label), or null when it uses a piece without a phrase. */
export function abilityRevisedText(def: CardDef, ability: AbilityDef): string | null {
  const extra = ['usesPerTurn', 'whileTired', 'fromDiscard', 'fromPantheon', 'afterReveal', 'unplayable', 'requires'];
  if (extra.some((k) => (ability as unknown as Record<string, unknown>)[k] !== undefined)) return null;
  if (ability.payer && Object.keys(ability.payer).length > 0) return null;
  const scope: Scope = { def, timing: ability.timing, vars: new Set() };
  try {
    const costs = ability.costs.map((c) => costText(c, scope));
    const effects = capital(effectsText(ability.effects, scope));
    return `${costs.length ? `${[costs[0], ...costs.slice(1).map(lower)].join(', ')}: ${lower(effects)}` : effects}.`;
  } catch (err) {
    if (err instanceof NoPhrase) return null;
    throw err;
  }
}

/**
 * The revised text of each printed ability (same order as `def.abilities`), null where it keeps its printed text.
 * Always-on abilities: one printed static line gets the card's statics, when they all have a phrase.
 */
export function revisedTexts(def: CardDef): (string | null)[] {
  const printed = def.abilities ?? [];
  const statics = printed.filter((a) => a.timing === 'static').length;
  return printed.map((a, i) => {
    if (a.timing === 'static') {
      if (statics !== 1 || !def.statics?.length) return null;
      try {
        return def.statics.map(staticText).join(' ');
      } catch (err) {
        if (err instanceof NoPhrase) return null;
        throw err;
      }
    }
    const ability = def.effects?.[i];
    return ability ? abilityRevisedText(def, ability) : null;
  });
}

/** Splits revised text into plain words, keyword chips and the tire icon, for drawing. */
export type TextPart = { kind: 'text' | 'keyword'; text: string } | { kind: 'tire' };
export function textParts(text: string): TextPart[] {
  const out: TextPart[] = [];
  const re = /\[\[([^\]]+)\]\]|\{T\}/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) });
    out.push(m[1] ? { kind: 'keyword', text: m[1] } : { kind: 'tire' });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}
