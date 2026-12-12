import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import type { CardDef } from '../../engine';
import { revisedTexts, textParts } from '../../data/revisedText';
import { useSettings } from '../../store/settingsStore';
import { cornersOf, darkNumbers, mix, mythIconOf, typeColor, type LiveNumbers } from '../cardStyle';
import { COLORS } from '../theme';
import { Art } from './CardFace';
import { EraChip } from './EraChip';
import { NumberBadge } from './NumberBadge';

const TIMING_LABEL: Record<string, string> = {
  influence: 'INFLUENCE',
  confrontation: 'CONFRONTATION',
  reveal: 'WHEN REVEALED',
  static: 'ALWAYS',
};

const PAPER = '#fbf8f2';
const INK = '#1a1620';
/** Least space between the last ability and the flavor quote. */
const FLAVOR_GAP = 6;
/** Effect box: side padding and the space under its text. */
const BOX_PAD = 10;
const BOX_BOTTOM = 6;
/** Ability text size and how much it shrinks per step when it doesn't fit. */
const TEXT_SIZE = 13;
const TEXT_LINE = 18;
const TEXT_STEP = 0.05;

/**
 * Revised text: keywords are chips (a thin rounded border in the text's color, centered on the line) and
 * "tire this card" is a small leaning card.
 */
function RichText({ text, color, scale }: { text: string; color: string; scale: number }) {
  const size = TEXT_SIZE * scale;
  return textParts(text).map((p, i) => {
    if (p.kind === 'text') return p.text;
    if (p.kind === 'keyword')
      return (
        <View key={i} style={[styles.chipWrap, { height: size }]}>
          <View style={[styles.chip, { borderColor: color, paddingHorizontal: 4 * scale, transform: [{ translateY: size * 0.12 }] }]}>
            <Text style={{ color, fontSize: size * 0.85, lineHeight: size * 1.1, fontWeight: 'bold' }}>{p.text}</Text>
          </View>
        </View>
      );
    // The tire icon: a card outline leaning to the left, like a tired card on the board.
    return (
      <View key={i} style={[styles.chipWrap, { height: size, width: size * 1.05 }]}>
        <View
          style={{
            width: size * 0.6, height: size * 0.85, borderWidth: 1.5, borderColor: color, borderRadius: 2,
            transform: [{ translateY: size * 0.12 }, { rotate: '-28deg' }],
          }}
        />
      </View>
    );
  });
}

/**
 * Colors of the effect box: a character's, equipment's or summon's is its card color watered down with black text
 * (the user's call, 2026-12-09, for equipment and summons); other cards keep the dark panel.
 */
function effectPalette(def: CardDef, color: string) {
  if (def.kind === 'character' || def.kind === 'equipment') {
    return { bg: mix(color, PAPER, 1 - CONFIG.ui.spotlightWash), traits: INK, rule: INK, ruleOpacity: 0.35, text: INK, label: INK, flavor: '#3a3440' };
  }
  return { bg: COLORS.panel, traits: COLORS.gold, rule: COLORS.gold, ruleOpacity: 0.45, text: COLORS.text, label: COLORS.gold, flavor: COLORS.muted };
}

/**
 * One card shown big: art on top, a slim name band in the middle, and the effect box (traits, a line, abilities, flavor) below.
 * The myth-colored frame is thin; numbers sit in ringed badges a few pixels in from the corners, STRENGTH top left with the
 * mythology's icon, POWER top right, COST bottom left.
 */
/**
 * An ability you use yourself (INFLUENCE or CONFRONTATION), by its index in `abilities`: `onPress` when you can use
 * it now (its text is the button), none when you can't (greyed). Abilities without an entry show as plain text.
 */
export interface AbilityUse {
  onPress?: () => void;
}

/** `era`: show the card's ERA under the top-left badge (collection and deck builder, never in a game). */
export function SpotlightCard({ def, width, live, uses, era }: { def: CardDef; width: number; live?: LiveNumbers; uses?: (AbilityUse | undefined)[]; era?: boolean }) {
  const { spotlightNameBand, spotlightBadge, spotlightBadgeInset, spotlightArtShare } = CONFIG.ui;
  const color = typeColor(def);
  const dark = mix(color, '#000000', 0.55);
  const badge = Math.round(width * spotlightBadge);
  const inset = Math.max(2, Math.round(width * spotlightBadgeInset));
  // The frame is just thick enough that the corners of the art and the effect box hide under the corner badges
  // (the box corner lies inside the circle: inset + r - frame <= r / sqrt 2), plus a pixel to spare.
  const frame = Math.ceil(inset + (badge / 2) * (1 - Math.SQRT1_2)) + 1;
  const height = width * CONFIG.ui.cardAspect;
  const band = Math.round(width * spotlightNameBand);
  const pal = effectPalette(def, color);
  const corners = cornersOf(def, live);
  const abilities = def.abilities ?? [];
  const mode = useSettings((st) => st.cardText);
  const revised = useMemo(() => (mode === 'revised' ? revisedTexts(def) : []), [mode, def]);
  const flavor = def.info?.flavor;
  // The flavor quote sits at the very bottom of the effect box, and only when it fits under the abilities.
  const [areaH, setAreaH] = useState(0);
  const [abilitiesH, setAbilitiesH] = useState(0);
  const [flavorH, setFlavorH] = useState(0);
  // The COST badge's corner of the box: the abilities stay above it (the box's bottom padding), and the quote sits beside it,
  // never over it, as low as it can. The quote shows only if the abilities still fit above it.
  const hasCost = corners.cost !== undefined;
  const boxBottom = hasCost ? badge + inset - frame + 4 : BOX_BOTTOM;
  const costSide = hasCost ? inset + badge - frame - 1 + 4 : BOX_PAD;
  // Abilities too long for the box shrink step by step until they fit (down to spotlightMinTextScale; past that the box scrolls).
  // The quote never causes shrinking: it simply hides.
  // Measured again after each step (the content size changes), so it keeps shrinking until the text fits. A new card starts at full size.
  const sizeKey = `${def.id}:${width}:${mode}`;
  const [fit, setFit] = useState({ key: sizeKey, scale: 1 });
  const textScale = fit.key === sizeKey ? fit.scale : 1;
  // Latest measurements, so whichever layout event comes last sees both.
  const measured = useRef({ area: 0, content: 0 });
  const shrinkToFit = () => {
    const { area, content } = measured.current;
    const min = CONFIG.ui.spotlightMinTextScale;
    if (area > 0 && content > area + 0.5 && textScale > min) {
      setFit({ key: sizeKey, scale: Math.max(min, Math.round((textScale - TEXT_STEP) * 100) / 100) });
    }
  };
  const flavorFits = areaH > 0 && flavorH > 0 && abilitiesH + FLAVOR_GAP + Math.max(0, flavorH - (boxBottom - BOX_BOTTOM)) <= areaH;
  return (
    <View style={{ width, height }}>
      <View style={[styles.card, { width, height, borderWidth: frame, borderColor: color, backgroundColor: color }]}>
        <View style={[styles.edge, { flex: spotlightArtShare * 100 }]}>
          <Art def={def} size={width * 0.3} />
        </View>
        <View style={[styles.band, { height: band, backgroundColor: color, backgroundImage: `linear-gradient(${color}, ${dark})` }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.name, { fontSize: width * (def.name.length > 14 ? 0.042 : 0.05) }]}>
            {def.name}
          </Text>
        </View>
        <View style={[styles.edge, styles.effectBox, { flex: (1 - spotlightArtShare) * 100, backgroundColor: pal.bg, paddingBottom: boxBottom }]}>
          {def.traits.length > 0 && (
            <>
              <Text style={[styles.traits, { color: pal.traits }]}>{def.traits.join(' · ')}</Text>
              {/* Separates the traits from the effects; stops short of the box's edges. */}
              <View style={[styles.divider, { backgroundColor: pal.rule, opacity: pal.ruleOpacity }]} />
            </>
          )}
          <View style={styles.area} onLayout={(e) => { const h = e.nativeEvent.layout.height; measured.current.area = h; setAreaH(h); shrinkToFit(); }}>
            <ScrollView>
              <View
                style={{ gap: 6 * textScale }}
                onLayout={(e) => { const h = e.nativeEvent.layout.height; measured.current.content = h; setAbilitiesH(h); shrinkToFit(); }}
              >
                {abilities.length === 0 && <Text style={[styles.muted, { color: pal.flavor }]}>No abilities.</Text>}
                {abilities.map((a, i) => {
                  const text = (
                    <Text style={{ color: pal.text, fontSize: TEXT_SIZE * textScale, lineHeight: TEXT_LINE * textScale }}>
                      {a.timing !== 'static' || def.kind === 'event' ? <Text style={[styles.timing, { color: pal.label }]}>{TIMING_LABEL[a.timing]}: </Text> : null}
                      {revised[i] ? <RichText text={revised[i]} color={pal.text} scale={textScale} /> : a.text}
                    </Text>
                  );
                  if (!uses) return <View key={i}>{text}</View>;
                  // In a game, on your card: an ability you can use now is its own button (tap its text, gold box);
                  // one you can't is greyed. Every ability keeps the same padding, so nothing moves when that changes.
                  const use = uses[i];
                  if (use?.onPress)
                    return (
                      <Pressable key={i} onPress={use.onPress} accessibilityRole="button" style={({ pressed }) => [styles.ability, styles.usable, pressed && styles.usablePressed]}>
                        {text}
                      </Pressable>
                    );
                  return (
                    <View key={i} style={[styles.ability, use && styles.spent]}>
                      {text}
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
          {flavor ? (
            <Text
              onLayout={(e) => setFlavorH(e.nativeEvent.layout.height)}
              style={[styles.flavor, { left: costSide, right: costSide, color: pal.flavor, opacity: flavorFits ? 1 : 0 }]}
              pointerEvents="none"
            >
              “{flavor}”
            </Text>
          ) : null}
        </View>
      </View>
      {/* Drawn over the frame, not inside it, so the badges sit close to the corners. */}
      {era && <EraChip era={def.era} color={color} dark={darkNumbers(def)} badge={badge} inset={inset} />}
      {(corners.attack !== undefined || mythIconOf(def) || CONFIG.ui.cardBadgeAlways) && (
        <NumberBadge value={corners.attack ?? ''} size={badge} color={color} icon={mythIconOf(def)} dark={darkNumbers(def)} style={{ top: inset, left: inset }} />
      )}
      {corners.power !== undefined && <NumberBadge value={corners.power} size={badge} color={color} dark={darkNumbers(def)} style={{ top: inset, right: inset }} />}
      {corners.cost !== undefined && <NumberBadge value={corners.cost} size={badge} color={color} dark={darkNumbers(def)} style={{ bottom: inset, left: inset }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 6, overflow: 'hidden' },
  edge: { overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0,0,0,0.55)' },
  band: {
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.35)', borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.5)',
  },
  name: { color: '#ffffff', fontWeight: 'bold', letterSpacing: 1.5, textAlign: 'center', textShadowColor: '#000000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  effectBox: { paddingHorizontal: BOX_PAD, paddingTop: 8, gap: 6 },
  divider: { height: 1, marginHorizontal: '5%' },
  traits: { fontSize: 11, fontWeight: 'bold', letterSpacing: 1, textAlign: 'center' },
  timing: { fontWeight: 'bold' },
  area: { flex: 1 },
  flavor: { position: 'absolute', bottom: BOX_BOTTOM, fontSize: 11.5, lineHeight: 15, fontStyle: 'italic', textAlign: 'center' },
  muted: { fontSize: 12, textAlign: 'center' },
  // An ability as a button: a thin rounded border with a soft shadow around its text (tap to use it); one you
  // can't use now is greyed. Same padding either way.
  ability: { borderWidth: 1, borderColor: 'transparent', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 3, marginHorizontal: 2, marginVertical: 2 },
  usable: { borderColor: 'rgba(0,0,0,0.28)', backgroundColor: 'rgba(255,255,255,0.45)', boxShadow: '0px 1px 3px rgba(0,0,0,0.35)' },
  usablePressed: { backgroundColor: 'rgba(0,0,0,0.08)', boxShadow: '0px 0px 1px rgba(0,0,0,0.35)' },
  spent: { opacity: 0.38 },
  chipWrap: { justifyContent: 'center', alignItems: 'center' },
  chip: { borderWidth: 1, borderRadius: 5, paddingVertical: 0 },
});
