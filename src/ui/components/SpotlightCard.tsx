import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import type { CardDef } from '../../engine';
import { cornersOf, mix, typeColor, type LiveNumbers } from '../cardStyle';
import { COLORS } from '../theme';
import { Art } from './CardFace';
import { MythIcon } from './MythIcon';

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

/** Colors of the effect box: a character's is its mythology color watered down with black text; other cards keep the dark panel. */
function effectPalette(def: CardDef, color: string) {
  if (def.kind === 'character') {
    return { bg: mix(color, PAPER, 1 - CONFIG.ui.spotlightWash), traits: INK, rule: INK, ruleOpacity: 0.35, text: INK, label: INK, flavor: '#3a3440' };
  }
  return { bg: COLORS.panel, traits: COLORS.gold, rule: COLORS.gold, ruleOpacity: 0.45, text: COLORS.text, label: COLORS.gold, flavor: COLORS.muted };
}

/** A round number badge like the printed cards': white ring, a light-to-dark shine, and (for ATTACK) the mythology's icon behind the number. */
function RingBadge({ value, size, color, icon, style }: { value: string; size: number; color: string; icon?: CardDef['mythology']; style: object }) {
  const dark = mix(color, '#000000', 0.6);
  const light = mix(color, '#ffffff', 0.4);
  const fit = value.length <= 2 ? 1 : value.length === 3 ? 0.78 : 0.64;
  return (
    <View
      style={[
        styles.badge,
        {
          width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(2, Math.round(size * 0.075)),
          backgroundColor: color,
          backgroundImage: `radial-gradient(circle at 35% 30%, ${light} 0%, ${color} 45%, ${dark} 100%)`,
          boxShadow: `0px 0px 0px ${Math.max(1, size * 0.04)}px ${dark}, 0px 2px 5px rgba(0,0,0,0.8)`,
        },
        style,
      ]}
    >
      {icon && (
        // Clipped to the inside of the ring, so the icon never spills over the circle.
        <View style={[styles.badgeIcon, { borderRadius: size / 2 }]}>
          <MythIcon mythology={icon} size={size * 0.56} color={dark} />
        </View>
      )}
      <Text numberOfLines={1} style={[styles.badgeText, { fontSize: size * 0.5 * fit }]}>{value}</Text>
    </View>
  );
}

/**
 * One card shown big: art on top, a slim name band in the middle, and the effect box (traits, a line, abilities, flavor) below.
 * The myth-colored frame is thin; numbers sit in ringed badges a few pixels in from the corners, ATTACK top left with the
 * mythology's icon, POWER top right, COST bottom left.
 */
export function SpotlightCard({ def, width, live }: { def: CardDef; width: number; live?: LiveNumbers }) {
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
  const sizeKey = `${def.id}:${width}`;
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
                {abilities.map((a, i) => (
                  <Text key={i} style={{ color: pal.text, fontSize: TEXT_SIZE * textScale, lineHeight: TEXT_LINE * textScale }}>
                    {a.timing !== 'static' || def.kind === 'event' ? <Text style={[styles.timing, { color: pal.label }]}>{TIMING_LABEL[a.timing]}: </Text> : null}
                    {a.text}
                  </Text>
                ))}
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
      {corners.attack !== undefined && (
        <RingBadge value={corners.attack} size={badge} color={color} icon={def.kind === 'character' ? def.mythology : undefined} style={{ top: inset, left: inset }} />
      )}
      {corners.power !== undefined && <RingBadge value={corners.power} size={badge} color={color} style={{ top: inset, right: inset }} />}
      {corners.cost !== undefined && <RingBadge value={corners.cost} size={badge} color={color} style={{ bottom: inset, left: inset }} />}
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
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderColor: '#eef2f8' },
  badgeIcon: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: 0.85 },
  badgeText: { color: '#ffffff', fontWeight: 'bold', textShadowColor: '#000000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
});
