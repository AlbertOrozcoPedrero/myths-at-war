import { memo } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { CONFIG } from '../../config';
import type { CardDef, Mythology } from '../../engine';
import { CARD_ART } from '../cardArt';
import { cornersOf, darkNumbers, mythIconOf, typeColor, type Corners, type LiveNumbers } from '../cardStyle';
import { COLORS, MYTHOLOGY_COLORS } from '../theme';
import { EraChip } from './EraChip';
import { NumberBadge } from './NumberBadge';
import { PowerOrb } from './PowerOrb';
import { TargetMark } from './TargetMark';
import { UsableMark } from './UsableMark';

/** Chip size for a card width: just big enough to read, leaving room for the art. */
export const chipFont = (width: number) => Math.max(8, Math.min(16, Math.round(width * 0.12)));

/**
 * The numbers in a card's corners: STRENGTH top left (with the mythology's icon, for a character; a pantheon has the icon alone there), POWER top right, COST bottom
 * left, in the same ringed badges as the spotlight, tucked right into the corners.
 */
export function CornerChips({ corners, width, color, icon, era, bottomInset = 0, margin, scale = 1, dark }: { corners: Corners; width: number; color: string; icon?: Mythology; era?: number; bottomInset?: number; margin?: number; scale?: number; dark?: boolean }) {
  const normal = Math.round(chipFont(width) * 1.9);
  // Bigger numbers on the board (a setting), but never so big the two top badges touch.
  const size = scale === 1 ? normal : Math.round(Math.max(normal, Math.min(normal * scale, width * CONFIG.ui.boardNumberMaxShare)));
  const m = margin ?? Math.max(1, Math.round(width * CONFIG.ui.cardBadgeInset)); // just room for the ring's shadow
  return (
    <>
      {/* The ERA tab under the top-left badge (drawn first, so the circle covers its top). */}
      {era !== undefined && <EraChip era={era} color={color} dark={dark} badge={size} inset={m} />}
      {/* Every card has a top-left badge (an empty one in the card's color when it shows nothing there: `cardBadgeAlways`). */}
      {(corners.attack !== undefined || icon || CONFIG.ui.cardBadgeAlways) && <NumberBadge value={corners.attack ?? ''} size={size} color={color} icon={icon} dark={dark} style={{ top: m, left: m }} />}
      {corners.power !== undefined && <NumberBadge value={corners.power} size={size} color={color} dark={dark} style={{ top: m, right: m }} />}
      {corners.cost !== undefined && <NumberBadge value={corners.cost} size={size} color={color} dark={dark} style={{ bottom: bottomInset + m, left: m }} />}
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
  /** In-game numbers (current STRENGTH and POWER). */
  live?: LiveNumbers;
  /** Show the name strip (collection and deck lists). In hand and on the board cards are art and numbers only. */
  named?: boolean;
  /** Border color override; the type color shows otherwise. */
  outline?: string;
  /** You can use or pick this card: a gold gem on its top edge (`UsableMark`); same size. */
  glow?: boolean;
  /** How many abilities you can still use (the gem shows the number). */
  uses?: number;
  /** Darken the card (0–1): a tired card. */
  shade?: number;
  /** A target you may pick now: the crosshair (`TargetMark`) on the bottom edge; the gem stays on top. */
  targetable?: boolean;
  /** The corner numbers' size, as a multiple of the normal one (board cards, by the Settings choice). */
  numberScale?: number;
  /** Show the card's ERA under the top-left badge (collection and deck builder, never in a game). */
  era?: boolean;
  /** The POWER orb's fire color: the pantheon of the player who controls it (its own mythology's if not given). */
  orbColor?: string;
  /** The card is drawn leaning this many degrees (a tired card): the POWER fire leans back and stays upright, the flame a little smaller (not the number). */
  orbUpright?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A card: type-colored frame, full art and corner numbers (and the name, where asked).
 * Always the same layout whether it's marked usable or not, so turning the mark on and off never rebuilds the card
 * (that reloaded its image, which flickered). It's also skipped when nothing it shows has changed.
 */
export const CardFace = memo(CardFaceView, sameCard);

function CardFaceView({ def, width, live, named, outline, glow, targetable, uses, shade, numberScale, era, orbColor, orbUpright, style }: Props) {
  const frame = frameWidth(width);
  const color = typeColor(def);
  const font = chipFont(width);
  const height = width * 1.4;
  // POWER in a fire orb in the middle (a character in play, or a resource collecting POWER on an oracle: the
  // user's call, 2026-12-12); the corner then shows a character's MAX POWER alone, a resource's nothing.
  const orb = CONFIG.ui.powerOrb && (def.kind === 'character' || def.kind === 'resource') && !!live;
  const orbSize = Math.round(width * CONFIG.ui.powerOrbShare);
  const card = (
    <View style={{ width, height }}>
      <View style={[styles.card, { width, height, borderWidth: frame, borderColor: outline ?? color, backgroundColor: color }]}>
        <Art def={def} size={width * 0.3} />
        {named && (
          <View style={[styles.nameStrip, { paddingLeft: def.kind === 'event' || def.kind === 'pantheon' ? 3 : font * 2.3 }]}>
            <Text numberOfLines={1} style={[styles.name, { fontSize: Math.max(8, Math.min(13, width * 0.09)) }]}>
              {def.name}
            </Text>
          </View>
        )}
      </View>
      {glow && <UsableMark width={width} count={uses} />}
      {targetable && <TargetMark width={width} height={height} />}
      {/* Drawn over the frame, not inside it, so the badges sit right in the corners (like the spotlight). */}
      {orb && live && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: (width - orbSize) / 2,
            top: height * CONFIG.ui.powerOrbY - orbSize / 2,
            transform: orbUpright ? [{ rotate: `${-orbUpright}deg` }] : [],
          }}
        >
          <PowerOrb power={live.power} size={orbSize} color={orbColor ?? MYTHOLOGY_COLORS[def.mythology]} flameScale={orbUpright ? CONFIG.ui.tiredOrbScale : 1} />
        </View>
      )}
      <CornerChips corners={orb && live ? { ...cornersOf(def, live), power: def.kind === 'character' ? String(live.maxPower) : undefined } : cornersOf(def, live)} width={width} color={color} icon={mythIconOf(def)} era={era ? def.era : undefined} scale={numberScale} dark={darkNumbers(def)} />
      {!!shade && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, { backgroundColor: `rgba(0,0,0,${shade})` }]} />}
    </View>
  );
  return <View style={style}>{card}</View>;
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
    a.targetable === b.targetable &&
    a.uses === b.uses &&
    a.shade === b.shade &&
    a.numberScale === b.numberScale &&
    a.era === b.era &&
    a.orbColor === b.orbColor &&
    a.orbUpright === b.orbUpright &&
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
  shade: { borderRadius: 3 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { flex: 1, width: '100%' },
  initial: { color: COLORS.bg, fontWeight: 'bold', opacity: 0.85 },
  nameStrip: { backgroundColor: 'rgba(20,17,28,0.88)', paddingVertical: 2, paddingRight: 3 },
  name: { color: COLORS.text, fontWeight: 'bold' },
});
