import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGame } from '../store/gameStore';
import { ActionButtons, BottomBar, TopBar } from './components/Bars';
import { HandLayer, HandShelf } from './components/HandShelf';
import { HandView } from './components/HandView';
import { LogDrawer } from './components/LogDrawer';
import { PlayShow } from './components/PlayShow';
import { TurnEndShow } from './components/TurnEndShow';
import { ActionMenu, CardView, ChoicePanel, EventLine, PhasePrompt, Toast } from './components/Overlays';
import { SceneSwitcher } from './components/SceneSwitcher';
import { Scene } from './components/Scenes';
import { cardActions, choiceScenes, mainButton, passedPlayer } from './interactions';
import { phaseLabel, phaseName } from './phaseLabel';
import { preloadArt } from './preloadArt';
import { Backdrop } from './fx/Backdrop';
import { other } from '../engine';
import { homeScene } from './scenes';
import { COLORS } from './theme';

/** The game board: fixed bars, scene switcher, one full-screen scene and the hand shelf. */
export function Board() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const view = useGame((s) => s.view);
  const selectedHand = useGame((s) => s.selectedHand);
  const picked = useGame((s) => s.picked);
  const { setView, dispatch, selectHand, openMenu, inspect, skipShow } = useGame.getState();
  // The end-of-turn show: the resolution shows the armies as they fought (the engine has already moved on).
  const show = useGame((s) => s.show[0]);
  // The offers' reveal keeps the reserves as they were until both coins are face-up.
  const shown = show?.kind === 'resolution' || show?.kind === 'offers' ? show.before : state;
  // Load every picture of this game's cards up front (both decks), so cards never blink on first show.
  useEffect(() => preloadArt(Object.keys(state.defs)), [state.defs]);
  const scene = show
    ? show.kind === 'play'
      ? view
      : show.kind === 'resolution'
        ? 'battle'
        : show.kind === 'reveal' || show.kind === 'deploy'
          ? 'oracles'
          : 'pantheon'
    : view;

  const home = homeScene(state.phase);
  const [area, setArea] = useState({ w: 0, h: 0, scene: 0 });
  const away = view !== home;

  const mb = mainButton(state, me, picked);
  const choosing = !!state.pending;
  const main = show
    ? { label: '…', waiting: true, onPress: () => {} }
    : choosing
    ? { label: mb.label, waiting: mb.waiting, onPress: () => mb.action && dispatch(mb.action) }
    : selectedHand
      ? { label: 'Cancel', onPress: () => selectHand(null) }
      : away
      ? { label: 'Back', onPress: () => setView(home) }
      : { label: mb.label, waiting: mb.waiting, onPress: () => mb.action && dispatch(mb.action) };

  const step = state.oracleStep;
  const canReset = !away && !choosing && step?.player === me && step.placed.some((n) => n > 0);
  const secondary = canReset ? { label: 'Reset', onPress: () => dispatch({ type: 'resetDistribution', player: me }) } : null;

  // The opening deal plays first; choices appear once the cards are in your hand.
  const dealing = useGame((s) => s.drawQueue.length > 0);
  const pantheonId = state.players[me].pantheonId;
  const pantheonActive = !choosing && cardActions(state, me, pantheonId).length > 0;

  // The bar says what to do only when that's more than the phase's name (the middle line already names the phase).
  const label = show ? null : selectedHand ? 'Choose a character' : phaseLabel(state, me);
  const status = label && label.toLowerCase() !== phaseName(state).toLowerCase() ? label : null;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <TopBar state={shown} me={me} />
      {/* Above the show's skip layer: tapping a scene during a show finishes the step (its numbers land), then goes there. */}
      <View style={show ? styles.overShow : undefined}>
        <SceneSwitcher
          current={scene}
          home={home}
          onSelect={(id) => {
            if (show) skipShow();
            setView(id);
          }}
          marked={show ? [] : choiceScenes(state, me)}
        />
      </View>
      <EventLine />
      {/* The scene and the hand shelf under it; the hand's cards are drawn over both (they open upward). */}
      {/* Not flattened away on phones, so the hand's layer stays inside it, under the menus below. */}
      <View style={styles.scene} collapsable={false} onLayout={(e) => setArea((a) => ({ ...a, w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }))}>
        {/* The board's background (fog, stars, each side's mythology icon), behind the scene and the hand shelf. */}
        <Backdrop width={area.w} height={area.h} sceneHeight={area.scene} myMyth={state.defs[state.cards[state.players[me].pantheonId].defId].mythology} oppMyth={state.defs[state.cards[state.players[other(me)].pantheonId].defId].mythology} />
        <View style={styles.scene} onLayout={(e) => setArea((a) => ({ ...a, scene: e.nativeEvent.layout.height }))}>
          <Scene scene={scene} />
          {!dealing && !show && <PhasePrompt />}
          {!dealing && !show && <ChoicePanel />}
          {/* The main button sits on your side of the middle line (not during a show). */}
          {/* Once you've passed, your PASSED chip takes the button's place (same size, so nothing jumps). */}
          {!show && !(main.waiting && passedPlayer(state) === me) && <ActionButtons main={main} secondary={secondary} />}
          <TurnEndShow />
          <PlayShow />
        </View>
        <HandShelf />
        <HandLayer />
      </View>
      <BottomBar
        state={shown}
        me={me}
        pantheon={{
          onPress: () => (pantheonActive ? openMenu(pantheonId) : inspect(pantheonId)),
        }}
        status={status}
      />
      <Toast />
      <ActionMenu />
      <LogDrawer />
      <HandView />
      <CardView />
      {/* Nothing to do during the end-of-turn show; a tap skips ahead. */}
      {show && <Pressable style={styles.blocker} onPress={skipShow} accessibilityLabel="Skip" />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scene: { flex: 1 },
  blocker: { ...StyleSheet.absoluteFill, zIndex: 40 },
  overShow: { zIndex: 41 },
});
