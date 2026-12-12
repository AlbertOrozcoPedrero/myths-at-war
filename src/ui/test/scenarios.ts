import { CONFIG } from '../../config';
import { CATALOG } from '../../data/catalog';
import { DEFAULT_DECKS } from '../../data/decks';
import { other, type GameState, type LogCard, type PlayerId } from '../../engine';
import { useGame } from '../../store/gameStore';
import { bannerKey } from '../phaseLabel';
import { makePlay, playSpeed, playTimeline } from '../playShow';
import { homeScene } from '../scenes';
import { addCharacter, addOracleCharacter, addOracleResource, addResource, atPhase, battleState, defsOf, resourceDefs, type CharacterSpec } from './stage';

/**
 * Test scenarios (the Test screen): each sets up a game state at the moment worth seeing, then (optionally) does
 * the move or plays the show to look at. Played against the bot, with the first two starter decks and a fixed
 * seed, so a scenario looks the same every time. Add one here to check a new animation or interaction.
 */
export interface Scenario {
  id: string;
  group: string;
  name: string;
  /** What to look at. */
  about: string;
  /** The game state to start from (a copy of a fresh game is passed in). */
  build: (game: GameState, me: PlayerId) => GameState;
  /** Done once the board is up: the move or show to watch. Run again with the Replay button. */
  run?: (me: PlayerId) => void;
}

const dispatch = (...args: Parameters<ReturnType<typeof useGame.getState>['dispatch']>) => useGame.getState().dispatch(...args);
const pass = (me: PlayerId) => dispatch({ type: 'pass', player: me });

/** Shows `source` played by `player` on `targets`: the game moves on to `after` and the play's show runs on it. */
function showPlay(after: GameState, player: PlayerId, source: string, targets: string[]) {
  const { game: before, me, stageShow } = useGame.getState();
  const card = (id: string): LogCard => ({ id, def: before.cards[id].defId });
  const play = makePlay(before, after, player, card(source), targets.map(card));
  useGame.setState({ game: after });
  stageShow([{ kind: 'play', turn: before.turn, play, ms: playTimeline(playSpeed(play, me)).ms }]);
}

/** A battle with these STRENGTH numbers: the opponent has passed; the run passes too and the battle is fought. */
const battle = (id: string, name: string, mine: number[], theirs: number[], about: string): Scenario => ({
  id,
  group: 'Battle',
  name,
  about,
  build: (g, me) => battleState(g, me, mine, theirs),
  run: pass,
});

/** A card played, shown as the game would after it resolved: `by` plays its pantheon card at `count` characters. */
function playShow(id: string, name: string, by: 'me' | 'opponent', count: number, about: string): Scenario {
  return {
    id,
    group: 'Played card',
    name,
    about,
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      const them = by === 'me' ? other(me) : me;
      for (let i = 0; i < count; i++) addCharacter(s, them, 'pantheon', { power: 3, attack: 2 + i });
      return s;
    },
    run: (me) => {
      const { game: s } = useGame.getState();
      const player = by === 'me' ? me : other(me);
      const targets = s.players[other(player)].pantheon;
      const next: GameState = JSON.parse(JSON.stringify(s));
      // The play has resolved: alternately -1 and +1 POWER; the targets show the old numbers until the beam lands.
      targets.forEach((id, i) => (next.cards[id].power += i % 2 === 0 ? -1 : 1));
      showPlay(next, player, s.players[player].pantheonId, targets);
    },
  };
}

/** Your pantheon card's ability (ASGARD: +2 POWER on your Norse character in an oracle), with one in oracle 1. */
function asgard(id: string, name: string, pick: boolean, about: string): Scenario {
  return {
    id,
    group: 'Choices',
    name,
    about,
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      addCharacter(s, me, 'pantheon', { power: 2 });
      addOracleCharacter(s, me, 0, 1);
      return s;
    },
    // Either you use it yourself (tap your pantheon card in the bottom bar), or it's used and picked for you.
    run: pick
      ? (me) => {
          dispatch({ type: 'useAbility', player: me, card: useGame.getState().game.players[me].pantheonId, ability: 0 });
          dispatch({ type: 'choose', player: me, cards: [useGame.getState().game.players[me].oracles[0].cards[0]] });
        }
      : undefined,
  };
}

export const SCENARIOS: Scenario[] = [
  battle('battle-win', 'Win 1 vs 1', [5], [3], 'Badges fly into the totals, your 5 runs over their 3 and explodes in their half: -2 flies to their reserve.'),
  battle('battle-tie', 'Tie 1 vs 1', [4], [4], 'The totals hit, bounce back, crack, and TIE stamps on the line. No shake, no reserve change.'),
  battle('battle-lose', 'Lose 1 vs 1', [2], [6], 'Their 6 runs over your 2: your half shakes and -4 flies to your reserve.'),
  battle('battle-run', '15 vs 13', [5, 4, 6], [3, 2, 1, 4, 3], 'Rows of badges, then the 15 charges through the 13 without stopping; it shatters into orbs and shards.'),
  battle('battle-alone', 'Only you on the battlefield', [4, 2], [], 'They have no characters there, so no bubble on their side: your 6 rushes across the line and explodes in their half; -6 flies to their reserve.'),
  battle('battle-alone-lose', 'Only them on the battlefield', [], [5], 'You have no characters there: their 5 flies alone into your half and explodes.'),
  battle('battle-empty', 'Empty battlefield', [], [], 'Nobody on the battlefield: no bubbles, just TIE.'),
  battle('battle-full', 'Full board 6 vs 6', [3, 1, 4, 2, 5, 2], [2, 6, 1, 3, 2, 4], 'Two rows each side, badges added row by row, left to right; totals end 17 vs 18.'),
  {
    id: 'turn-end',
    group: 'Turn',
    name: 'Battle → next turn',
    about: 'A small battle, then the reorganization and the next turn: the phase banners and the oracles flipping one by one.',
    build: (g, me) => battleState(g, me, [3], [2]),
    run: pass,
  },
  {
    id: 'meditate',
    group: 'Moves',
    name: 'Meditate',
    about: 'Your character tilts (tired), a light swirls into its POWER badge, the badge pulses and +2P floats up.',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      addCharacter(s, me, 'pantheon', { power: 1 });
      return s;
    },
    run: (me) => {
      const s = useGame.getState().game;
      dispatch({ type: 'meditate', player: me, card: s.players[me].pantheon[s.players[me].pantheon.length - 1] });
    },
  },
  {
    id: 'oracle-discard',
    group: 'Moves',
    name: 'Oracle discard',
    about: 'A face-up oracle card with no POWER is discarded: it lifts out glowing and burns away like an event.',
    build: (g, me) => {
      const s = atPhase(g, 'oracle', me);
      const o = s.players[me].oracles[0];
      o.revealed = true;
      s.cards[o.cards[0]].power = 0;
      return s;
    },
    run: (me) => dispatch({ type: 'discardOracle', player: me, card: useGame.getState().game.players[me].oracles[0].cards[0] }),
  },
  {
    id: 'passed',
    group: 'Moves',
    name: 'Opponent passed',
    about: 'The PASSED chip on the middle line (their side). Pass too to end the phase, or do something to clear it.',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      addCharacter(s, me, 'pantheon', { power: 2 });
      s.passes = 1;
      return s;
    },
  },
  playShow('play-opponent', 'Opponent activates a card', 'opponent', 2, 'Their pantheon card slides in at the middle left, pulses with a red glow (two of your characters change: -1P, +1P) and slides back out.'),
  playShow('play-mine', 'You activate a card', 'me', 2, 'Yours, the same speed, with a blue glow.'),
  asgard('asgard-oracle', 'ASGARD on an oracle', false, 'Your turn: tap ASGARD in the bottom bar, use it (+2P on your Norse character in an oracle) and pick the oracle card yourself.'),
  asgard('asgard-tab', 'ASGARD, tap a tab mid-show', true, 'ASGARD is used and the oracle card picked for you: while the show plays, tap Pantheon (or another tab) to see what happens.'),
  {
    id: 'hand-limit',
    group: 'Choices',
    name: 'Discard to hand limit',
    about: `Your hand is over the limit when the turn ends: after the battle and the draw, discard down to ${CONFIG.handLimit}.`,
    build: (g, me) => {
      const s = battleState(g, me, [3], [2]);
      const pl = s.players[me];
      pl.hand.push(...pl.designDeck.splice(0, Math.max(0, CONFIG.handLimit + 1 - pl.hand.length)));
      return s;
    },
    run: pass,
  },
  // A crowded pantheon: 20, 30 and 40 of yours (and two-thirds as many of theirs), with none, 10%, 20% and 30% tired.
  ...[20, 30, 40].flatMap((n) =>
    [0, 10, 20, 30].map(
      (pct): Scenario => ({
        id: `crowd-${n}-${pct}`,
        group: 'Crowded pantheon',
        name: `${n} in your pantheon, ${pct}% tired`,
        about: `${n} characters for you and ${Math.round((n * 2) / 3)} for them, ${pct}% of each tired: tired ones move to a small back row once a pantheon has ${CONFIG.ui.tiredRowFrom} or more.`,
        build: (g, me) => {
          const s = atPhase(g, 'influence', me);
          // Spread the tired ones through the pantheon, not bunched at the start.
          const tiredAt = (i: number) => Math.floor(((i + 1) * pct) / 100) > Math.floor((i * pct) / 100);
          for (let i = 0; i < n; i++) addCharacter(s, me, 'pantheon', { power: (i % 4) + 1, attack: (i % 5) + 1, tired: tiredAt(i) });
          const theirs = Math.round((n * 2) / 3);
          for (let i = 0; i < theirs; i++) addCharacter(s, other(me), 'pantheon', { power: (i % 3) + 1, attack: (i % 4) + 2, tired: tiredAt(i) });
          return s;
        },
      }),
    ),
  ),
  // Who still has something to play? Ready characters with an ability (they glow), ones that can only meditate (they
  // don't) and tired ones, shuffled through a crowded pantheon.
  ...[20, 30, 40].map(
    (n): Scenario => ({
      id: `crowd-mix-${n}`,
      group: 'Crowded pantheon',
      name: `${n} mixed: abilities, meditate only, tired`,
      about: `${n} characters in random order: about a quarter with an ability to use (they glow), a fifth tired, the rest can only meditate (no glow). Is it easy to see who still has something to play?`,
      build: (g, me) => {
        const s = atPhase(g, 'influence', me);
        // A fixed shuffle, so the test looks the same every time.
        let seed = n * 7919;
        const roll = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
        for (let i = 0; i < n; i++) {
          const r = roll();
          addCharacter(s, me, 'pantheon', { power: (i % 4) + 1, attack: (i % 5) + 1, ability: r < 0.25, tired: r >= 0.25 && r < 0.45 });
        }
        for (let i = 0; i < Math.round((n * 2) / 3); i++) {
          const r = roll();
          addCharacter(s, other(me), 'pantheon', { power: (i % 3) + 1, attack: (i % 4) + 2, ability: r < 0.25, tired: r >= 0.25 && r < 0.45 });
        }
        return s;
      },
    }),
  ),
  // Stacks: identical characters show as one card with ×N. Groups of copies (some all carrying the same equipment and
  // summons) plus singles, shuffled.
  ...[
    { id: 'stack-20', name: '20 with copies', gear: false, n: 20 },
    { id: 'stack-gear-30', name: '30 with copies, same equipment', gear: true, n: 30 },
    { id: 'stack-gear-40', name: '40 with copies, same equipment', gear: true, n: 40 },
  ].map(
    ({ id, name, gear, n }): Scenario => ({
      id,
      group: 'Crowded pantheon',
      name,
      about: 'Identical characters (same card, numbers, tired or not, same equipment) stack into one card with ×N. Some groups carry the same 5 pieces of equipment, or the same 2 summons.',
      build: (g, me) => {
        const s = atPhase(g, 'influence', me);
        let seed = n * 104729;
        const roll = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
        const fill = (p: PlayerId, total: number) => {
          const plain = defsOf(s, p, 'plain');
          const ability = defsOf(s, p, 'ability');
          const eq = defsOf(s, p, 'equipment');
          const sm = defsOf(s, p, 'summon');
          const pick = <T,>(xs: T[], i: number) => xs[i % Math.max(1, xs.length)];
          // [how many, spec]: copies of one card each.
          const groups: [number, CharacterSpec][] = [
            [Math.round(total * 0.25), { def: pick(plain, 0), power: 2, gear: gear ? eq.slice(0, 5) : [] }],
            [Math.round(total * 0.15), { def: pick(ability, 0), power: 1, gear: gear ? sm.slice(0, 2) : [] }],
            [Math.round(total * 0.15), { def: pick(plain, 1), power: 3 }],
            [Math.round(total * 0.1), { def: pick(plain, 2), power: 1, tired: true }],
          ];
          const specs: CharacterSpec[] = groups.flatMap(([k, spec]) => Array.from({ length: k }, () => spec));
          for (let i = specs.length; i < total; i++) specs.push({ def: pick(plain, 3 + i), power: (i % 4) + 1, ability: false });
          // Shuffle (fixed), so copies are spread out the way a real game would leave them.
          for (let i = specs.length - 1; i > 0; i--) {
            const j = Math.floor(roll() * (i + 1));
            [specs[i], specs[j]] = [specs[j], specs[i]];
          }
          for (const spec of specs) addCharacter(s, p, 'pantheon', spec);
        };
        fill(me, n);
        fill(other(me), Math.round((n * 2) / 3));
        return s;
      },
    }),
  ),
  // Where the pantheon grid adds a row or shrinks its cards, with no copies (every card different, so nothing stacks).
  ...[5, 6, 10, 11, 12, 13, 15, 16, 21, 22].map(
    (n): Scenario => ({
      id: `rows-${n}`,
      group: 'Pantheon rows (no copies)',
      name: `${n} different cards`,
      about: `${n} characters, all different, so nothing stacks: see how big the cards are and how many rows they take.`,
      build: (g, me) => {
        const s = atPhase(g, 'influence', me);
        for (let i = 0; i < n; i++) addCharacter(s, me, 'pantheon', { power: i + 1, attack: (i % 5) + 1 });
        return s;
      },
    }),
  ),
  {
    id: 'stack-split',
    group: 'Crowded pantheon',
    name: 'A card leaves its stack',
    about: 'Six copies stacked (×6) among 14 other cards. One of them meditates (tired, +POWER), so it isn’t identical any more: it leaves the stack and shows right next to it (×5).',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      const plain = defsOf(s, me, 'plain');
      for (let i = 0; i < 20; i++) addCharacter(s, me, 'pantheon', i % 3 === 1 && i < 18 ? { def: plain[0], power: 2, attack: 2 } : { power: i + 3, attack: (i % 5) + 1 });
      return s;
    },
    run: (me) => {
      const s = useGame.getState().game;
      const copies = s.players[me].pantheon.filter((id) => s.cards[id].power === 2 && !s.cards[id].tired);
      if (copies[3]) dispatch({ type: 'meditate', player: me, card: copies[3] });
    },
  },
  // Resources with a CONFRONTATION ability show on the Battlefield too, while their player has characters there.
  ...[
    { id: 'bf-res', name: 'Battle resources, both sides', theirs: [3, 2] },
    { id: 'bf-res-alone', name: 'Battle resources, they have no fighters', theirs: [] },
  ].map(
    ({ id, name, theirs }): Scenario => ({
      id,
      group: 'Battlefield',
      name,
      about: theirs.length
        ? 'Each side has 2 resources with a CONFRONTATION ability (shown on the Battlefield after the fighters) and 1 without (only in the pantheon).'
        : 'They have battle resources but no characters on the Battlefield, so theirs don’t show there; yours do.',
      build: (g, me) => {
        const s = battleState(g, me, [3, 2, 4], theirs);
        for (const p of [me, other(me)]) {
          const battle = resourceDefs(s, p, true);
          battle.slice(0, 2).forEach((d) => addResource(s, p, d));
          const quiet = resourceDefs(s, p, false);
          if (quiet[0]) addResource(s, p, quiet[0]);
        }
        s.passes = 0;
        return s;
      },
    }),
  ),
  {
    id: 'oracle-power',
    group: 'Oracles',
    name: 'Oracle cards with and without POWER',
    about: 'Face-up characters on your oracles with 0, 2, 0 and 5 POWER: every pile should be the same size.',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      [0, 2, 0, 5].forEach((power, n) => n < s.players[me].oracles.length && addOracleCharacter(s, me, n, power));
      [3, 0].forEach((power, n) => addOracleCharacter(s, other(me), n, power));
      return s;
    },
  },
  {
    id: 'oracle-resources',
    group: 'Oracles',
    name: 'Resources on the oracles',
    about: 'Face-up resources on your oracles with 0, 1, 3 and 5 POWER, theirs with 2 and 0: the POWER they collected shows in a fire in the middle (spent and grey at 0), no badge in the corner.',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      [0, 1, 3, 5].forEach((power, n) => n < s.players[me].oracles.length && addOracleResource(s, me, n, power));
      [2, 0].forEach((power, n) => addOracleResource(s, other(me), n, power));
      return s;
    },
  },
  {
    id: 'oracle-distribute',
    group: 'Oracles',
    name: 'Distribution: POWER onto an oracle',
    about: 'Your Distribution with face-up characters on your oracles (no POWER yet): one POWER goes onto the second one. The pile must keep its size.',
    build: (g, me) => {
      const s = atPhase(g, 'oracle', me);
      [0, 0, 0, 0].forEach((power, n) => n < s.players[me].oracles.length && addOracleCharacter(s, me, n, power));
      s.oracleStep = { player: me, movesLeft: 3, placed: s.players[me].oracles.map(() => 0), revealNext: s.players[me].oracles.length, afterReveal: [] };
      return s;
    },
    run: (me) => dispatch({ type: 'distribute', player: me, oracle: 1 }),
  },
  // Destroyed cards burn where they were, in their mythology's color. (The test removes them by hand, as an effect would.)
  ...[
    { id: 'burn-char', name: 'A character is destroyed', gear: 0, gearOnly: false, theirs: false },
    { id: 'burn-char-gear', name: 'A character with 3 equipment is destroyed', gear: 3, gearOnly: false, theirs: false },
    { id: 'burn-gear', name: 'An equipment is destroyed', gear: 2, gearOnly: true, theirs: false },
    { id: 'burn-theirs', name: 'Their character with 2 equipment is destroyed', gear: 2, gearOnly: false, theirs: true },
  ].map(
    ({ id, name, gear, gearOnly, theirs }): Scenario => ({
      id,
      group: 'Destroyed',
      name,
      about: gearOnly
        ? 'One of the two pieces of equipment on the middle character is destroyed: it rises off the character as a card and burns. The character stays.'
        : gear
          ? 'The middle character is destroyed: it lifts while its equipment rises off it as cards, all at once, and everything burns in its mythology’s color.'
          : 'The middle character is destroyed: it lifts and burns away in its mythology’s color, and the others close the gap.',
      build: (g, me) => {
        const s = atPhase(g, 'influence', me);
        const p = theirs ? other(me) : me;
        const eq = defsOf(s, p, 'equipment');
        for (let i = 0; i < 5; i++) addCharacter(s, p, 'pantheon', { power: i + 1, attack: i + 1, gear: i === 2 ? eq.slice(0, gear) : [] });
        addCharacter(s, theirs ? me : other(me), 'pantheon', { power: 2 });
        return s;
      },
      run: (me) => {
        const s: GameState = JSON.parse(JSON.stringify(useGame.getState().game));
        const pl = s.players[theirs ? other(me) : me];
        const target = pl.pantheon[2];
        if (gearOnly) {
          const g = s.cards[target].attachments.shift();
          if (g) pl.designDiscard.push(g);
        } else {
          pl.pantheon = pl.pantheon.filter((x) => x !== target);
          pl.godsDiscard.push(target);
          pl.designDiscard.push(...s.cards[target].attachments);
          s.cards[target].attachments = [];
        }
        useGame.setState({ game: s });
      },
    }),
  ),
  // Picking an equipment or summon as a target: it sits on its character, so the character lights up and fans it out.
  {
    id: 'target-gear',
    group: 'Targeting',
    name: 'Target an equipment or summon',
    about:
      'You play an action that tires an equipment. Characters carrying one light up: tap one to fan out its pieces, then tap a glowing piece to pick it.',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      const eq = [...defsOf(s, me, 'equipment'), ...defsOf(s, other(me), 'equipment')];
      const sm = [...defsOf(s, me, 'summon'), ...defsOf(s, other(me), 'summon')];
      addCharacter(s, me, 'pantheon', { power: 3, gear: [eq[0], sm[0]].filter(Boolean) });
      addCharacter(s, me, 'pantheon', { power: 2 });
      addCharacter(s, other(me), 'pantheon', { power: 2, gear: eq.slice(1, 4) });
      addCharacter(s, other(me), 'pantheon', { power: 4 });
      s.defs.crocodile_pens ??= CATALOG.crocodile_pens;
      const card = 'test-tire-gear';
      s.cards[card] = { id: card, defId: 'crocodile_pens', owner: me, power: 0, tired: false, attachments: [] };
      s.players[me].hand.push(card);
      s.players[me].reserve = 10;
      return s;
    },
    run: (me) => dispatch({ type: 'playCard', player: me, card: 'test-tire-gear' }),
  },
  {
    id: 'cancel-after-paying',
    group: 'Targeting',
    name: 'Cancel after paying (Mitsudomoe)',
    about:
      'CONFRONTATION, your move. You play Mitsudomoe: pick your character (it pays 1 and gains 2), then press Cancel instead of picking the enemy. Everything goes back as it was.',
    build: (g, me) => {
      const s = atPhase(g, 'confrontation', me);
      addCharacter(s, me, 'battlefield', { power: 3 });
      addCharacter(s, me, 'battlefield', { power: 2 });
      addCharacter(s, other(me), 'battlefield', { power: 4 });
      addCharacter(s, other(me), 'battlefield', { power: 2 });
      s.defs.mitsudomoe ??= CATALOG.mitsudomoe;
      const card = 'test-mitsudomoe';
      s.cards[card] = { id: card, defId: 'mitsudomoe', owner: me, power: 0, tired: false, attachments: [] };
      s.players[me].hand.push(card);
      return s;
    },
    run: (me) => dispatch({ type: 'playCard', player: me, card: 'test-mitsudomoe' }),
  },
  {
    id: 'crowd-battle',
    group: 'Crowded board',
    name: '12 vs 12 on the battlefield',
    about: 'Twelve characters each on the battlefield, before the battle. Pass to see the clash with that many badges.',
    build: (g, me) => battleState(g, me, Array.from({ length: 12 }, (_, i) => (i % 5) + 1), Array.from({ length: 12 }, (_, i) => (i % 4) + 2)),
    run: undefined,
  },
  {
    id: 'log',
    group: 'Play log',
    name: 'Log with targets',
    about: 'Swipe in from the right edge: phase dividers, card pictures, a line with 6 targets (+4 chip). Tap a line or a target for the carousel.',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      const opp = other(me);
      const theirs = [0, 1, 2, 3, 4, 5].map(() => addCharacter(s, opp, 'pantheon', { power: 2 }));
      const mine = addCharacter(s, me, 'pantheon', { power: 2 });
      const card = (id: string): LogCard => ({ id, def: s.cards[id].defId });
      const name = (id: string) => s.defs[s.cards[id].defId].name;
      const lines: [string, LogCard[]][] = [
        ['—— DISTRIBUTION ——', []],
        [`P${me}: ${name(mine)} enters the pantheon`, [card(mine)]],
        ['—— INFLUENCE ——', []],
        [`P${me} meditates with ${name(mine)}`, [card(mine)]],
        [`P${me} uses ${name(s.players[me].pantheonId)} → ${name(theirs[0])}`, [card(s.players[me].pantheonId), card(theirs[0])]],
        [`P${opp} uses ${name(s.players[opp].pantheonId)} → ${theirs.map(name).join(', ')}`, [card(s.players[opp].pantheonId), ...theirs.map(card)]],
      ];
      s.log = lines.map(([text]) => text);
      s.logCards = lines.map(([, cards]) => cards);
      return s;
    },
  },
  {
    id: 'gear-0-10',
    group: 'Equipment',
    name: 'Characters with 0 to 10 equipment',
    about:
      'Your turn, 11 characters in your pantheon carrying 0, 1, 2 … 10 pieces each: weapons, armor, amulets, chariots, books, poison, cauldrons, other equipment and summons mixed (yours first, the rest from any mythology so every icon shows). The even ones (2, 4, 6, 8, 10) carry only equipment with an INFLUENCE ability, so several can be used at once. The characters have INFLUENCE abilities too: the even ones two (Greek hephaestus), the odd ones one; every third is tired (Meditate greyed); every fourth (3, 7) has 0 POWER (its fire nearly spent). A Smithy sits face-up on each of your oracles (for the second ability of Hephaestus). Usable ones have the gold gem.',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      const myth = s.players[me].mythology;
      // One list per badge icon (and summons, and equipment with no icon), the player's own mythology first.
      const icons = ['WEAPON', 'ARMOR', 'SUMMON', 'AMULET', 'CHARIOT', 'BOOK', 'POISON', 'CAULDRON', 'OTHER'];
      const all = Object.values(CATALOG).flatMap((d) => (d.kind === 'equipment' && !d.token ? [d] : []));
      const iconOf = (d: (typeof all)[number]) =>
        d.summon ? 'SUMMON' : (icons.find((i) => i !== 'SUMMON' && i !== 'OTHER' && d.traits.includes(i)) ?? 'OTHER');
      const listsOf = (pool: typeof all) =>
        icons
          .map((i) => pool.filter((d) => iconOf(d) === i).sort((x, y) => Number(y.mythology === myth) - Number(x.mythology === myth)))
          .filter((l) => l.length > 0);
      const mixed = listsOf(all);
      // Only equipment with an INFLUENCE ability (usable now, when its condition is met), to see several on one card.
      const influence = listsOf(all.filter((d) => d.effects?.some((e) => e?.timing === 'influence')));
      // Characters with INFLUENCE abilities: two (only hephaestus has two) or one (the player's mythology first).
      const chars = Object.values(CATALOG).filter((d) => d.kind === 'character' && !d.token);
      const inf = (d: (typeof chars)[number]) => (d.effects ?? []).filter((e) => e?.timing === 'influence').length;
      const two = chars.filter((d) => inf(d) === 2);
      const one = chars.filter((d) => inf(d) === 1).sort((x, y) => Number(y.mythology === myth) - Number(x.mythology === myth));
      for (let n = 0; n <= 10; n++) {
        const lists = n % 2 === 0 ? influence : mixed;
        const gear = Array.from({ length: n }, (_, k) => {
          const list = lists[(k + n) % lists.length];
          const d = list[(n + k) % list.length];
          s.defs[d.id] = d;
          return d.id;
        });
        const who = n % 2 === 0 && two.length > 0 ? two[0] : one[n % one.length];
        s.defs[who.id] = who;
        addCharacter(s, me, 'pantheon', { def: who.id, power: n % 4 === 3 ? 0 : 1 + (n % 3), attack: 1 + (n % 4), gear, tired: n % 3 === 2 });
      }
      // A Smithy face-up on every one of your oracles, for Hephaestus's second ability (gain 1 POWER on a Smithy).
      const smithy = CATALOG.smithy;
      s.defs[smithy.id] = smithy;
      s.players[me].oracles.forEach((o, k) => {
        const sid = `test-smithy-${k}`;
        s.cards[sid] = { id: sid, defId: smithy.id, owner: me, power: 0, tired: false, attachments: [] };
        o.cards.unshift(sid);
        o.revealed = true;
      });
      addCharacter(s, other(me), 'pantheon', { power: 2 });
      return s;
    },
  },
  {
    id: 'battle-assigned',
    group: 'Battle',
    name: 'Cards going to battle',
    about: 'Assignment, your turn: three of your characters and two of the opponent are already sent to battle (crossed swords over the art), the rest stay. One of yours is tired.',
    build: (g, me) => {
      const s = atPhase(g, 'assignment', me);
      const mine = [0, 1, 2, 3, 4].map((k) => addCharacter(s, me, 'pantheon', { power: 3, attack: 2 + k, tired: k === 4 }));
      const theirs = [0, 1, 2].map((k) => addCharacter(s, other(me), 'pantheon', { power: 3, attack: 1 + k }));
      s.assigned = [mine[0], mine[2], mine[4], theirs[0], theirs[1]];
      return s;
    },
  },
];

/** Starts a scenario: a fresh game against the bot, moved to the scenario's state (no deal, no banner replay). */
export function startScenario(sc: Scenario) {
  const store = useGame.getState();
  store.startGame({ opponent: 'bot', myDeck: DEFAULT_DECKS[0], opponentDeck: DEFAULT_DECKS[1] }, CONFIG.ui.testSeed);
  const { game, me, gameNo } = useGame.getState();
  const s = sc.build(game, me);
  useGame.setState({
    game: s,
    show: [],
    landed: [],
    drawQueue: [],
    view: homeScene(s.phase),
    selectedHand: null,
    menuCard: null,
    picked: [],
    bannerDone: bannerKey(gameNo, s, undefined),
  });
}
