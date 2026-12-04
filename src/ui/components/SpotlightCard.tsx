import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CardDef } from '../../engine';
import { cornersOf, textOn, typeColor, type LiveNumbers } from '../cardStyle';
import { COLORS } from '../theme';
import { Art, CornerChips, chipFont, frameWidth } from './CardFace';

const TIMING_LABEL: Record<string, string> = {
  influence: 'INFLUENCE',
  confrontation: 'CONFRONTATION',
  reveal: 'WHEN REVEALED',
  static: 'ALWAYS',
};

/**
 * One card shown big, as a real card: art on top (60%), the name across the
 * middle, and an effect box (traits, then abilities) below (40%). Numbers sit in the
 * corners like on every card.
 */
export function SpotlightCard({ def, width, live }: { def: CardDef; width: number; live?: LiveNumbers }) {
  const color = typeColor(def);
  const frame = frameWidth(width) + 1;
  const font = chipFont(width);
  const height = width * 1.4;
  const abilities = def.abilities ?? [];
  return (
    <View style={{ width, height }}>
      <View style={[styles.card, { width, height, borderWidth: frame, borderColor: color, backgroundColor: color }]}>
        <View style={styles.artHalf}>
          <Art def={def} size={width * 0.3} />
        </View>
        <View style={[styles.nameBar, { paddingHorizontal: 8 }]}>
          <Text numberOfLines={2} style={[styles.name, { color: textOn(color), fontSize: Math.min(20, width * (def.name.length > 14 ? 0.05 : 0.065)) }]}>
            {def.name}
          </Text>
        </View>
        <View style={[styles.effectBox, { paddingBottom: font * 1.9 + 6 }]}>
          {def.traits.length > 0 && (
            <>
              <Text style={styles.traits}>{def.traits.join(' · ')}</Text>
              {/* Separates the traits from the effects; stops short of the box's edges. */}
              <View style={styles.divider} />
            </>
          )}
          <ScrollView contentContainerStyle={{ gap: 6 }}>
            {abilities.length === 0 && <Text style={styles.muted}>No abilities.</Text>}
            {abilities.map((a, i) => (
              <Text key={i} style={styles.text}>
                {a.timing !== 'static' || def.kind === 'event' ? <Text style={styles.timing}>{TIMING_LABEL[a.timing]}: </Text> : null}
                {a.text}
              </Text>
            ))}
          </ScrollView>
        </View>
      </View>
      {/* Drawn over the frame, not inside it, so the badges sit right in the corners. */}
      <CornerChips corners={cornersOf(def, live)} width={width} color={color} margin={Math.round(frame * 0.4)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 6, overflow: 'hidden' },
  nameBar: { paddingVertical: 6, alignItems: 'center' },
  name: { fontWeight: 'bold', letterSpacing: 1, textAlign: 'center' },
  artHalf: { flex: 3 }, // 60% art

  effectBox: { flex: 2, // 40% text
    backgroundColor: COLORS.panel, paddingHorizontal: 10, paddingTop: 8, gap: 6 },
  divider: { height: 1, backgroundColor: COLORS.gold, opacity: 0.45, marginHorizontal: '5%' },
  traits: { color: COLORS.gold, fontSize: 11, fontWeight: 'bold', letterSpacing: 1, textAlign: 'center' },
  text: { color: COLORS.text, fontSize: 13, lineHeight: 18 },
  timing: { color: COLORS.gold, fontWeight: 'bold' },
  muted: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
});
