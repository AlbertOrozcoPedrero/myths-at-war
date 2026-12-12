import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { CONFIG } from '../../config';
import { inkNudge } from '../inkCenter';
import type { Mythology } from '../../engine';
import { mix } from '../cardStyle';
import { MythIcon } from './MythIcon';

/**
 * A round number badge like the printed cards': white ring, a light-to-dark shine in the card's color, and (for a character's
 * STRENGTH) the mythology's icon behind the number. The same badge on every card, big (spotlight) or small (hand, board, collection).
 */
export function NumberBadge({ value, size, color, icon, style, textScale = 1, dark: blackDigits = false }: { value: string; size: number; color: string; icon?: Mythology; style?: StyleProp<ViewStyle>; /** Bigger or smaller digits in the same ring. */ textScale?: number; /** Black digits (Greek characters, `darkNumbers()`). */ dark?: boolean }) {
  const dark = mix(color, '#000000', 0.6);
  const light = mix(color, '#ffffff', 0.4);
  // POWER / MAX POWER ("3/9") splits the badge along a "/" line, one number centered in each half (the user's
  // design, 2026-12-11). Anything else is one number in the middle.
  const split = /^(-?\d+)\/(-?\d+)$/.exec(value);
  const line = Math.max(0.75, size * CONFIG.ui.badgeSplitLine); // the "/": thin (the user's call), black on black-digit badges
  // Small badges get a thinner ring and a softer shadow, so the number keeps its room.
  const ring = Math.max(1, Math.round(size * 0.075));
  return (
    <View
      style={[
        styles.badge,
        {
          width: size, height: size, borderRadius: size / 2, borderWidth: ring,
          backgroundColor: color,
          backgroundImage: `radial-gradient(circle at 35% 30%, ${light} 0%, ${color} 45%, ${dark} 100%)`,
          boxShadow: `0px 0px 0px ${Math.max(0.5, size * 0.04)}px ${dark}, 0px ${size < 30 ? 1 : 2}px ${size < 30 ? 3 : 5}px rgba(0,0,0,0.8)`,
        },
        style,
      ]}
    >
      {icon && (
        // Clipped to the inside of the ring, so the icon never spills over the circle.
        <View style={[styles.icon, { borderRadius: size / 2 }, !value && styles.iconAlone, !!value && blackDigits && styles.iconFaint]}>
          {/* With no number (a pantheon) the icon is the badge's content: bigger and light, like the number would be. Behind black digits it's only a shade darker than the badge and faint, or the digit looks doubled (the user's call). */}
          <MythIcon mythology={icon} size={size * (value ? 0.56 : 0.62)} color={value ? (blackDigits ? mix(color, '#000000', 0.2) : dark) : '#ffffff'} />
        </View>
      )}
      {split ? (
        <>
          <View style={[styles.divider, blackDigits && styles.darkDivider, { width: size - 2 * ring, height: line, top: (size - 2 * ring) / 2 - line / 2 }]} />
          {[split[1], split[2]].map((v, i) => {
            const d = size * CONFIG.ui.badgeSplitOffset * (i === 0 ? -1 : 1);
            const f = size * (v.length <= 1 ? CONFIG.ui.badgeSplitFont : CONFIG.ui.badgeSplitFont2) * textScale;
            return <Digits key={i} text={v} font={f} cx={size / 2 + d} cy={size / 2 + d} box={f * 2} ring={ring} inner={size - 2 * ring} small={size < 30} black={blackDigits} />;
          })}
        </>
      ) : (
        !!value && <Digits text={value} font={size * 0.5 * fitOf(value) * textScale} cx={size / 2} cy={size / 2} box={size} ring={ring} inner={size - 2 * ring} small={size < 30} black={blackDigits} />
      )}
    </View>
  );
}

/** How much smaller a number is drawn so it fits inside the ring: two digits fit, a sign takes room too ("+1"). */
function fitOf(value: string) {
  const wide = value.length + (/[^0-9]/.test(value) && value.length === 2 ? 0.6 : 0);
  return wide <= 2 ? 1 : wide <= 2.6 ? 0.85 : value.length === 3 ? 0.78 : 0.64;
}

/**
 * A number centered on (cx, cy) of the badge: a box `box` tall with the text one line exactly as tall, moved by where
 * the digits' ink really sits in that line (`inkNudge`; the font's line box sat them a pixel or two off). Positions
 * are inside the ring, so everything is shifted back by it. Black digits get a soft white shadow instead of the black one (a white outline was
 * tried and dropped, the user's call 2026-12-11).
 */
function Digits({ text, font, cx, cy, box, ring, inner, small, black }: { text: string; font: number; cx: number; cy: number; box: number; ring: number; inner: number; small: boolean; black: boolean }) {
  const ink = inkNudge(text, font, box);
  const w = inner; // a text box can't be wider than the inside of the ring (on the web it's capped there)
  const at = { width: w, height: box, lineHeight: box, left: cx - w / 2 - ring + ink.dx, top: cy - box / 2 - ring + ink.dy, fontSize: font };
  return (
    <>
      <Text numberOfLines={1} style={[styles.text, at, black ? styles.darkText : [styles.lightText, { textShadowRadius: small ? 2 : 3 }]]}>
        {text}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderColor: '#eef2f8' },
  icon: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: 0.85 },
  darkText: { color: '#111111', textShadowColor: 'rgba(255,255,255,0.9)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 3 },
  darkDivider: { backgroundColor: '#111111' },
  divider: { position: 'absolute', left: 0, backgroundColor: '#eef2f8', transform: [{ rotate: '-45deg' }] },
  iconFaint: { opacity: 0.12 },
  iconAlone: { opacity: 1, filter: 'drop-shadow(0px 1px 1px #000000)' },
  // Each color has its own shadow, set in full (a later style didn't override the first one's on the web, so black
  // digits kept a hard black shadow and looked doubled).
  text: { position: 'absolute', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false, fontWeight: 'bold' },
  lightText: { color: '#ffffff', textShadowColor: '#000000', textShadowOffset: { width: 0, height: 1 } },
});
