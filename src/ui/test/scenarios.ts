import { CONFIG } from '../../config';
import { DEFAULT_DECKS } from '../../data/decks';
import { other, type GameState, type LogCard, type PlayerId } from '../../engine';
import { useGame } from '../../store/gameStore';
import { bannerKey } from '../phaseLabel';
import { makePlay, playSpeed, playTimeline } from '../playShow';
import { homeScene } from '../scenes';
import { addCharacter, addOracleCharacter, atPhase, battleState } from './stage';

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

/** A battle with these ATTACK numbers: the opponent has passed; the run passes too and the battle is fought. */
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
  playShow('play-mine', 'You activate a card', 'me', 2, 'Yours, a bit faster, with a blue glow.'),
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
  {
    id: 'crowd-pantheon',
    group: 'Crowded board',
    name: '20 in your pantheon',
    about: 'You have 20 characters in your pantheon and they have 12: is it still easy to read?',
    build: (g, me) => {
      const s = atPhase(g, 'influence', me);
      for (let i = 0; i < 20; i++) addCharacter(s, me, 'pantheon', { power: (i % 4) + 1, attack: (i % 5) + 1, tired: i % 6 === 0 });
      for (let i = 0; i < 12; i++) addCharacter(s, other(me), 'pantheon', { power: (i % 3) + 1, attack: (i % 4) + 2 });
      return s;
    },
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
