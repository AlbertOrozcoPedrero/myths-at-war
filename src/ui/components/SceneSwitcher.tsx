import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SCENES, type SceneId } from '../scenes';
import { COLORS, PIXEL_BORDER } from '../theme';

interface Props {
  current: SceneId;
  home: SceneId;
  onSelect: (scene: SceneId) => void;
}

/** Tabs for the three scenes. A dot marks the phase's home scene. */
export function SceneSwitcher({ current, home, onSelect }: Props) {
  return (
    <View style={styles.row}>
      {SCENES.map((s) => {
        const on = s.id === current;
        return (
          <Pressable key={s.id} onPress={() => onSelect(s.id)} style={[styles.tab, on && styles.tabOn]}>
            <Text style={[styles.label, on && styles.labelOn]}>{s.label}</Text>
            {s.id === home && <View style={styles.dot} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 6, backgroundColor: COLORS.bg },
  tab: { ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 5 },
  tabOn: { borderColor: COLORS.gold, backgroundColor: COLORS.panelHigh },
  label: { color: COLORS.muted, fontSize: 12 },
  labelOn: { color: COLORS.text, fontWeight: 'bold' },
  dot: { position: 'absolute', top: -3, right: -3, width: 7, height: 7, backgroundColor: COLORS.gold },
});
