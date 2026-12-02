import { useMemo } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG } from '../config';
import { useGame } from '../store/gameStore';
import { BottomBar, TopBar } from './components/Bars';
import { HandShelf } from './components/HandShelf';
import { ActionMenu, CardView, EventLine, PhasePrompt, Toast } from './components/Overlays';
import { SceneSwitcher } from './components/SceneSwitcher';
import { Scene } from './components/Scenes';
import { mainButton } from './interactions';
import { phaseLabel } from './phaseLabel';
import { homeScene, neighbourScene } from './scenes';
import { COLORS } from './theme';

/** The game board: fixed bars, scene switcher, one full-screen scene and the hand shelf. */
export function Board() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const view = useGame((s) => s.view);
  const selectedHand = useGame((s) => s.selectedHand);
  const { setView, dispatch, selectHand } = useGame.getState();

  const home = homeScene(state.phase);
  const away = view !== home;

  // Horizontal swipe moves between scenes.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < CONFIG.ui.swipeThreshold) return;
          const { view: v, setView: go } = useGame.getState();
          go(neighbourScene(v, g.dx < 0 ? 1 : -1));
        },
      }),
    [],
  );

  const mb = mainButton(state, me);
  const main = selectedHand
    ? { label: 'Cancel', onPress: () => selectHand(null) }
    : away
      ? { label: 'Back', onPress: () => setView(home) }
      : { label: mb.label, waiting: mb.waiting, onPress: () => mb.action && dispatch(mb.action) };

  const step = state.oracleStep;
  const canReset = !away && step?.player === me && step.placed.some((n) => n > 0);
  const secondary = canReset ? { label: 'Reset', onPress: () => dispatch({ type: 'resetDistribution', player: me }) } : null;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <TopBar state={state} me={me} />
      <SceneSwitcher current={view} home={home} onSelect={setView} />
      <EventLine />
      <View style={styles.scene} {...pan.panHandlers}>
        <Scene scene={view} />
        <PhasePrompt />
      </View>
      <HandShelf />
      <BottomBar
        state={state}
        me={me}
        phaseLabel={selectedHand ? 'Choose a character' : phaseLabel(state, me)}
        main={main}
        secondary={secondary}
      />
      <Toast />
      <ActionMenu />
      <CardView />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scene: { flex: 1 },
});
