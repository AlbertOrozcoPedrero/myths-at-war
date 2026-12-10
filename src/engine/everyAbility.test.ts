import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, toDeck } from '../data/decks';
import { answerChoice, answerOption, putCounters, startEvent } from './effects/engine';
import { applyAction, createGame, legalActions, validate } from './index';
import type { Action, CardDef, GameState, PlayerId } from './types';

/**
 * Uses every ability of every card once on a busy board (characters, gods,
 * resources, equipment, summons, discards and hands on both sides) and checks
 * nothing breaks: no crash, no negative POWER or reserve, and every choice can be answered.
 */
let n = 0;
const defs = Object.values(CATALOG).filter((d) => !d.unplayable);
const byKind = (k: CardDef['kind'], test: (d: CardDef) => boolean = () => true) => defs.find((d) => d.kind === k && test(d))!.id;
const GOD = byKind('character', (d) => d.traits.includes('GOD') && d.traits.includes('SUMMONER'));
const MORTAL = byKind('character', (d) => !d.traits.includes('GOD') && !d.traits.includes('GODDESS'));
const RESOURCE = byKind('resource', (d) => (d.effects ?? []).some(Boolean));
const WEAPON = byKind('equipment', (d) => d.kind === 'equipment' && d.slot === 'weapon' && !d.summon);
const SUMMON = byKind('equipment', (d) => d.kind === 'equipment' && !!d.summon);
const EVENT = byKind('event');
/** Characters with traits abilities look for. */
const TRAITED = ['HERO', 'MADMAN', 'CREATURE', 'GREAT OLD ONE', 'WARRIOR', 'SPIRIT', 'SAMURAI', 'MONSTER'].flatMap((tr) =>
  defs.filter((d) => d.kind === 'character' && !d.unplayable && d.traits.includes(tr)).slice(0, 1).map((d) => d.id),
);
const ACTION = byKind('action');

function add(s: GameState, p: PlayerId, defId: string, zone: 'pantheon' | 'battlefield' | 'hand' | 'godsDiscard' | 'designDiscard', power = 4) {
  const id = `e${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: p, power, tired: false, attachments: [] };
  s.players[p][zone].push(id);
  return id;
}
function attach(s: GameState, carrier: string, defId: string) {
  const id = `e${n++}`;
  s.defs[defId] ??= CATALOG[defId];
  s.cards[id] = { id, defId, owner: s.cards[carrier].owner, power: 0, tired: false, attachments: [] };
  s.cards[carrier].attachments.push(id);
  return id;
}

function busyBoard(mythology: CardDef['mythology']): GameState {
  const s = createGame({ seed: 7, catalog: CATALOG, decks: [toDeck(DEFAULT_DECKS[0]), toDeck(DEFAULT_DECKS[1])] });
  s.turn = 3;
  s.active = 0;
  s.priority = 0;
  s.oracleStep = null;
  for (const p of [0, 1] as PlayerId[]) {
    s.players[p].reserve = 20;
    for (const zone of ['pantheon', 'battlefield'] as const) {
      const god = add(s, p, GOD, zone, 5);
      attach(s, god, WEAPON);
      attach(s, god, SUMMON);
      // Voodoo counters (ERA II): two on a mortal on each side, put there by the other player.
      putCounters(s, add(s, p, MORTAL, zone, 3), 2, (1 - p) as PlayerId);
      add(s, p, MORTAL, zone, 0);
    }
    // Exile (ERA II): a character, an event and an action in each player's exile.
    for (const d of [MORTAL, EVENT, ACTION]) {
      const id = `e${n++}`;
      s.defs[d] ??= CATALOG[d];
      s.cards[id] = { id, defId: d, owner: p, power: 0, tired: false, attachments: [] };
      (s.players[p].exile ??= []).push(id);
    }
    add(s, p, RESOURCE, 'pantheon', 0);
    const tired = add(s, p, MORTAL, 'pantheon', 2);
    s.cards[tired].tired = true;
    for (const d of TRAITED) add(s, p, d, 'pantheon', 2);
    // Characters of the card's own mythology: one ready, one tired, a god and a resource in an oracle.
    const same = defs.filter((d) => d.mythology === mythology && d.kind === 'character');
    if (same.length) {
      add(s, p, same[0].id, 'pantheon', 3);
      s.cards[add(s, p, same[same.length - 1].id, 'pantheon', 3)].tired = true;
    }
    for (const d of [MORTAL, RESOURCE, EVENT, GOD]) add(s, p, d, 'godsDiscard', 0);
    for (const d of [WEAPON, SUMMON, ACTION]) add(s, p, d, 'designDiscard', 0);
    add(s, p, ACTION, 'hand', 0);
    add(s, p, WEAPON, 'hand', 0);
    // Oracle 0: a face-up god and a resource of the card's mythology below; oracle 1 stays face-down.
    const god = defs.find((d) => d.kind === 'character' && d.mythology === mythology && d.traits.includes('GOD'))?.id ?? GOD;
    const res = defs.find((d) => d.kind === 'resource' && d.mythology === mythology)?.id ?? RESOURCE;
    for (const defId of [res, god]) {
      const id = `e${n++}`;
      s.defs[defId] ??= CATALOG[defId];
      s.cards[id] = { id, defId, owner: p, power: 1, tired: false, attachments: [] };
      s.players[p].oracles[0].cards.unshift(id);
    }
    s.players[p].oracles[0].revealed = true;
    s.players[p].oracles[1].revealed = false;
  }
  return s;
}

/** Answers every pending choice with the first valid answer (never cancel). */
function settle(s: GameState, event: boolean): GameState {
  for (let i = 0; i < 60 && s.pending; i++) {
    const who = s.pending.player;
    const answers = legalActions(s, who).filter((a) => a.type !== 'cancel') as Action[];
    expect(answers.length).toBeGreaterThan(0);
    const a = answers[0];
    if (event) {
      if (a.type === 'choose') answerChoice(s, a.cards);
      else if (a.type === 'chooseOption') answerOption(s, a.option);
    } else s = applyAction(s, a);
  }
  expect(s.pending).toBeNull();
  return s;
}

function sane(s: GameState) {
  for (const pl of s.players) expect(pl.reserve).toBeGreaterThanOrEqual(0);
  for (const c of Object.values(s.cards)) if (c.power < 0) throw new Error(`${s.defs[c.defId].name} has ${c.power} POWER`);
}

describe('every ability on a busy board', () => {
  it('can be used (or says why not) without breaking anything', () => {
    const notUsable: string[] = [];
    let used = 0;
    for (const d of defs) {
      (d.effects ?? []).forEach((ability, index) => {
        if (!ability) return;
        const s = busyBoard(d.mythology);
        const label = `${d.id} ${d.name} [${index}]`;
        try {
          if (ability.timing === 'reveal') {
            const id = `e${n++}`;
            s.defs[d.id] ??= d;
            s.cards[id] = { id, defId: d.id, owner: 0, power: 0, tired: false, attachments: [] };
            s.players[0].oracles[0].cards.unshift(id);
            s.phase = 'oracle';
            const r = startEvent(s, 0, id);
            if (r === 'waiting') settle(s, true);
            sane(s);
            used++;
            return;
          }
          s.phase = ability.timing;
          let card: string;
          let action: Action;
          const zone = ability.timing === 'confrontation' && !ability.fromPantheon ? 'battlefield' : 'pantheon';
          if (d.kind === 'action') {
            card = add(s, 0, d.id, 'hand', 0);
            action = { type: 'playCard', player: 0, card };
          } else {
            if (d.kind === 'pantheon') {
              card = `e${n++}`;
              s.defs[d.id] ??= d;
              s.cards[card] = { id: card, defId: d.id, owner: 0, power: 0, tired: false, attachments: [] };
              s.players[0].pantheonId = card;
              s.players[0].pantheonCard = d.id;
            } else if (ability.fromDiscard) card = add(s, 0, d.id, 'godsDiscard', 0);
            else if (d.kind === 'equipment') card = attach(s, add(s, 0, GOD, zone, 5), d.id);
            else card = add(s, 0, d.id, zone, 5);
            action = { type: 'useAbility', player: 0, card, ability: index };
          }
          const why = validate(s, action);
          if (why) {
            notUsable.push(`${label}: ${why}`);
            return;
          }
          let after = applyAction(s, action);
          after = settle(after, false);
          sane(after);
          used++;
        } catch (e) {
          throw new Error(`${label}: ${(e as Error).message}`);
        }
      });
    }
    console.log(`${used} abilities used; not usable on this board:\n${notUsable.join('\n')}`);
    // ERA II cards often need a rare target (a SPIRIT, a NEWS card, a tired resource…); their own tests cover those.
    const era2 = notUsable.filter((l) => CATALOG[l.split(' ')[0]].era === 2).length;
    expect(notUsable.length - era2).toBeLessThan(20);
    // The binder batch of 2026-12-10 added more (Rishis and Tamil Nadu need a SEER, Vanaras an empty enemy battlefield,
    // Pandora and Bhutas oracles with no POWER, Durvasas a PORTAL); binder2026.test.ts covers them.
    expect(era2).toBeLessThan(50);
  });
});
