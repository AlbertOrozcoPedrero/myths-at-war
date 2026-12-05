import { memo } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { CardDef } from '../../engine';
import { CARD_ART } from '../cardArt';
import { cornersOf, textOn, typeColor, type Corners, type LiveNumbers } from '../cardStyle';
import { COLORS, MYTHOLOGY_COLORS } from '../theme';
import { PulseGlow } from './Pulse';

/** Chip size for a card width: just big enough to read, leaving room for the art. */
export const chipFont = (width: number) => Math.max(8, Math.min(16, Math.round(width * 0.12)));

/** A round number badge in the card's type color, lifted off the art by a shadow. Longer numbers (6/6) get a smaller font to stay inside the circle. */
function Chip({ value, font, color, style }: { value: string; font: number; color: string; style: StyleProp<ViewStyle> }) {
  const size = Math.round(font * 1.9);
  const fit = value.length <= 2 ? 1 : value.length === 3 ? 0.78 : 0.64;
  return (
    <View style={[styles.chip, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]}>
      <Text numberOfLines={1} style={[styles.chipText, { fontSize: font * fit, color: textOn(color) }]}>{value}</Text>
    </View>
  );
}

/** The numbers in a card's corners: ATTACK top left, POWER top right, COST bottom left, in round badges of the card's type color. */
export function CornerChips({ corners, width, color, bottomInset = 0, margin }: { corners: Corners; width: number; color: string; bottomInset?: number; margin?: number }) {
  const font = chipFont(width);
  const m = margin ?? Math.max(1, Math.round(width * 0.015)); // tucked into the corner, with room for the shadow
  return (
    <>
      {corners.attack !== undefined && <Chip value={corners.attack} font={font} color={color} style={{ top: m, left: m }} />}
      {corners.power !== undefined && <Chip value={corners.power} font={font} color={color} style={{ top: m, right: m }} />}
      {corners.cost !== undefined && <Chip value={corners.cost} font={font} color={color} style={{ bottom: bottomInset + m, left: m }} />}
    </>
  );
}

/** Thickness of the type-colored frame. */
export const frameWidth = (width: number) => Math.max(2, Math.round(width * 0.04));

/** The card's illustration, filling the frame; cards without one yet show the mythology color and the name's initial. */
export function Art({ def, size }: { def: CardDef; size: number }) {
  const art = CARD_ART[def.id];
  // expo-image keeps decoded pictures in memory, so a card that appears again (opening the hand, a
  // card moving, the end of a reveal) shows at once instead of loading and blinking. No fade-in.
  if (art) return <Image source={art as number} style={styles.image} contentFit="cover" cachePolicy="memory-disk" transition={null} />;
  return (
    <View style={[styles.art, { backgroundColor: MYTHOLOGY_COLORS[def.mythology] }]}>
      <Text style={[styles.initial, { fontSize: size }]}>{def.name[0]}</Text>
    </View>
  );
}

interface Props {
  def: CardDef;
  width: number;
  /** In-game numbers (current ATTACK and POWER). */
  live?: LiveNumbers;
  /** Show the name strip (collection and deck lists). In hand and on the board cards are art and numbers only. */
  named?: boolean;
  /** Border color override; the type color shows otherwise. */
  outline?: string;
  /** Pulse a white glow around it: you can use or pick this card. */
  glow?: boolean;
  /** Darken the card (0–1): a tired card. */
  shade?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A card: type-colored frame, full art and corner numbers (and the name, where asked).
 * Always the same layout whether it glows or not, so turning the glow on and off never rebuilds the card
 * (that reloaded its image, which flickered). It's also skipped when nothing it shows has changed.
 */
export const CardFace = memo(CardFaceView, sameCard);

function CardFaceView({ def, width, live, named, outline, glow, shade, style }: Props) {
  const frame = frameWidth(width);
  const color = typeColor(def);
  const font = chipFont(width);
  const card = (
    <View style={[styles.card, { width, height: width * 1.4, borderWidth: frame, borderColor: outline ?? color, backgroundColor: color }]}>
      <Art def={def} size={width * 0.3} />
      {named && (
        <View style={[styles.nameStrip, { paddingLeft: def.kind === 'event' || def.kind === 'pantheon' ? 3 : font * 2.3 }]}>
          <Text numberOfLines={1} style={[styles.name, { fontSize: Math.max(8, Math.min(13, width * 0.09)) }]}>
            {def.name}
          </Text>
        </View>
      )}
      <CornerChips corners={cornersOf(def, live)} width={width} color={color} />
      {!!shade && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${shade})` }]} />}
    </View>
  );
  // The glow sits outside the card's frame, so it needs a wrapper the card's size.
  return (
    <View style={style}>
      {glow && <PulseGlow />}
      {card}
    </View>
  );
}

/** Whether two sets of props draw the same card (the engine hands out new objects on every move). */
function sameCard(a: Props, b: Props): boolean {
  const la = a.live;
  const lb = b.live;
  const sameLive = la === lb || (!!la && !!lb && la.attack === lb.attack && la.power === lb.power && la.maxPower === lb.maxPower && la.cost === lb.cost);
  return (
    a.def.id === b.def.id &&
    a.width === b.width &&
    a.named === b.named &&
    a.outline === b.outline &&
    a.glow === b.glow &&
    a.shade === b.shade &&
    sameLive &&
    shallowEqual(StyleSheet.flatten(a.style) ?? {}, StyleSheet.flatten(b.style) ?? {})
  );
}

function shallowEqual(a: object, b: object): boolean {
  const ka = Object.keys(a) as (keyof typeof a)[];
  return ka.length === Object.keys(b).length && ka.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
}

const styles = StyleSheet.create({
  card: { borderRadius: 3, overflow: 'hidden' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { flex: 1, width: '100%' },
  initial: { color: COLORS.bg, fontWeight: 'bold', opacity: 0.85 },
  nameStrip: { backgroundColor: 'rgba(20,17,28,0.88)', paddingVertical: 2, paddingRight: 3 },
  name: { color: COLORS.text, fontWeight: 'bold' },
  chip: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.35)', boxShadow: '0px 1px 3px rgba(0,0,0,0.8)' },
  chipText: { fontWeight: 'bold' },
});
