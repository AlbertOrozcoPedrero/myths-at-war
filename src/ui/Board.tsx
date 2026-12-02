import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG } from '../config';
import type { PlayerId } from '../engine';
import { BottomBar, TopBar } from './components/Bars';
import { HandShelf } from './components/HandShelf';
import { SceneSwitcher } from './components/SceneSwitcher';
import { Scene } from './components/Scenes';
import { botStep, createDemoGame } from './demo';
import { phaseLabel } from './phaseLabel';
import { homeScene, neighbourScene, type SceneId } from './scenes';
import { COLORS } from './theme';

const ME: PlayerId = 0;

/** The game board: fixed bars, scene switcher, one full-screen scene and the hand shelf. */
export function Board() {
  const [game, setGame] = useState(() => createDemoGame());
  const { state } = game;
  const home = homeScene(state.phase);
  const [view, setView] = useState<SceneId>(home);

  // A new phase brings the board back to its home scene.
  useEffect(() => setView(home), [home, state.turn]);

  // Horizontal swipe moves between scenes.
  const viewRef = useRef(view);
  viewRef.current = view;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < CONFIG.ui.swipeThreshold) return;
          setView(neighbourScene(viewRef.current, g.dx < 0 ? 1 : -1));
        },
      }),
    [],
  );

  const away = view !== home;
  // Until actions are wired, the main button lets the bots play the next move (demo).
  const onMain = () => {
    if (away) setView(home);
    else if (state.phase === 'gameOver') setGame(createDemoGame(game.botRng));
    else setGame((g) => botStep(g.state, g.botRng));
  };
  const mainLabel = away ? 'Back' : state.phase === 'gameOver' ? 'New game' : 'Next';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <TopBar state={state} me={ME} />
      <SceneSwitcher current={view} home={home} onSelect={setView} />
      <View style={styles.scene} {...pan.panHandlers}>
        <Scene state={state} me={ME} scene={view} />
      </View>
      <HandShelf state={state} me={ME} playable={state.phase === 'influence' || state.phase === 'confrontation'} />
      <BottomBar state={state} me={ME} phaseLabel={phaseLabel(state, ME)} mainLabel={mainLabel} onMain={onMain} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scene: { flex: 1 },
});
