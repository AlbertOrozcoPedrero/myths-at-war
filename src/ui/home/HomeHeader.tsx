import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { COLORS } from '../theme';
import { HomeStage, type HomeHold } from './HomeStage';
import type { HomeShow } from './homeShow';

/**
 * The top of the main screen: the gods' stage and the title in a banner over its bottom, below the
 * gods' faces (like the phase banners in a game). The main screen editor shows the very same thing.
 * `overlay` lies over the stage (the editor's drag area).
 */
export function HomeHeader({ width, height, show, hold, restart, active, onTitleLongPress, overlay }: {
  width: number;
  height: number;
  show: HomeShow;
  hold?: HomeHold;
  restart?: number;
  /** False while the screen is covered: the gods aren't drawn (and a new pair is picked on return). */
  active?: boolean;
  onTitleLongPress?: () => void;
  overlay?: ReactNode;
}) {
  const bandH = CONFIG.ui.phaseBannerHeight;
  const titleSize = Math.min(34, width * 0.08);
  return (
    <View style={{ width, height: height + bandH * 0.25 }}>
      <HomeStage width={width} height={height} show={show} hold={hold} restart={restart} active={active} />
      {overlay}
      <Pressable onLongPress={onTitleLongPress} delayLongPress={800} style={[styles.band, { top: height - bandH * 0.75, height: bandH }]}>
        <View style={[styles.edge, { top: 0 }]} />
        <Text style={[styles.title, { fontSize: titleSize, letterSpacing: titleSize * 0.14 }]} numberOfLines={1}>
          MYTHS AT WAR
        </Text>
        <View style={[styles.edge, { bottom: 0 }]} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(20,17,28,0.94)', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  edge: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: COLORS.gold },
  title: { color: COLORS.gold, fontWeight: 'bold', textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
});
