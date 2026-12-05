import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { attackOf, maxPowerOf, type GameState } from '../../engine';
import { textOn } from '../cardStyle';
import { COLORS, GEAR_ICON_DEFAULT, GEAR_ICONS, TYPE_COLORS } from '../theme';
import { CardFace, chipFont } from './CardFace';
import { PowerFloats } from './PowerFloats';
import { PulseGlow } from './Pulse';

interface Props {
  state: GameState;
  id: string;
  width: number;
  height: number;
  /** Side color: who owns it (shown only when it fights for the other side). */
  sideColor: string;
  /** Something can be done with it right now. */
  highlight?: boolean;
  /** Picked for a choice of several cards. */
  picked?: boolean;
  /** Chosen to go to battle. */
  assigned?: boolean;
  /** Equipment on it whose ability you can use now: its badge pulses and the unit gets a ϟ. */
  usableGear?: string[];
  /** Faded: you're picking a target and this card isn't one. */
  dim?: boolean;
}

/**
 * A card on the board: full art with live ATTACK and POWER in the corners, always full size.
 * A character's equipment shows as small badges on its bottom edge (one per piece, by type); tap the
 * card to see the whole unit. Was: equipment cards behind it, each sticking out above as a
 * tab (character + equipment = a "unit"). Names and text show only in the spotlight.
 */
export function CardToken({ state, id, width, height, highlight, picked, assigned, usableGear = [], dim }: Props) {
  const c = state.cards[id];
  const def = state.defs[c.defId];
  const live = def.kind === 'character' ? { attack: attackOf(state, id), power: c.power, maxPower: maxPowerOf(state, id) } : undefined;
  const { gearIconsShown, cardAspect } = CONFIG.ui;

  // The character always gets its full size; its equipment shows as small badges on its bottom edge.
  const cardH = Math.min(height, width * cardAspect);
  const cardW = Math.floor(cardH / cardAspect);
  const font = chipFont(cardW);
  // Usable equipment first, so its glow always shows.
  const gear = [...c.attachments].sort((a, b) => Number(usableGear.includes(b)) - Number(usableGear.includes(a)));
  const shown = gear.slice(0, gearIconsShown);
  const gearSize = Math.round(font * 1.7);

  const { tiredTiltDeg, tiredScale, tiredShade, dimOpacity } = CONFIG.ui;
  // A tired card leans left (and shrinks a little so the lean still fits its spot) and darkens.
  const tired = c.tired;
  const tiredStyle = tired ? { transform: [{ rotate: `${tiredTiltDeg}deg` }, { scale: tiredScale }] } : null;
  return (
    <View style={[{ width, height, alignItems: 'center', justifyContent: 'flex-end' }, dim && { opacity: dimOpacity }]}>
      <View style={{ width: cardW, height: cardH }}>
        <View style={tiredStyle}>
          <CardFace def={def} width={cardW} live={live} glow={highlight && !picked} shade={tired ? tiredShade : 0} />
        </View>
        {/* POWER gained or lost floats up from the badge (outside the tilt, so it rises straight). */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: cardW, height: cardH, zIndex: 30 }}>
          <PowerFloats cardId={id} power={c.power} width={cardW} height={cardH} />
        </View>
        {/* Equipment: one badge per piece, by type; a usable one glows, a tired one is dim. Not tilted:
            equipment on a tired character isn't tired. */}
        {gear.length > 0 && (
          <View pointerEvents="none" style={[styles.gearRow, { bottom: -gearSize / 2, gap: Math.max(2, font * 0.25) }]}>
            {shown.map((g) => {
              const gd = state.defs[state.cards[g].defId];
              const icon = gd.traits.map((t) => GEAR_ICONS[t]).find(Boolean) ?? GEAR_ICON_DEFAULT;
              return (
                <View key={g} style={[{ width: gearSize, height: gearSize }, state.cards[g].tired && { opacity: 0.5 }]}>
                  {usableGear.includes(g) && <PulseGlow radius={gearSize} />}
                  <View style={[styles.gear, { width: gearSize, height: gearSize, borderRadius: gearSize / 2, backgroundColor: TYPE_COLORS.equipment }]}>
                    <Text style={[styles.gearText, { fontSize: font * 0.95, color: textOn(TYPE_COLORS.equipment) }]}>{icon}</Text>
                  </View>
                </View>
              );
            })}
            {gear.length > shown.length && (
              <View style={[styles.gear, styles.gearMore, { height: gearSize, borderRadius: gearSize / 2, paddingHorizontal: font * 0.35 }]}>
                <Text style={[styles.gearText, { fontSize: font * 0.85, color: COLORS.text }]}>+{gear.length - shown.length}</Text>
              </View>
            )}
          </View>
        )}
        {usableGear.length > 0 && (
          <View style={[styles.bolt, { width: font * 1.8, height: font * 1.8, borderRadius: font * 0.9, right: -font * 0.4, bottom: -font * 0.4 }]}>
            <Text style={[styles.boltText, { fontSize: font }]}>ϟ</Text>
          </View>
        )}
        {picked && (
          <View style={[styles.picked, { top: cardH / 2 - font, width: font * 2, height: font * 2, borderRadius: font, left: cardW / 2 - font }]}>
            <Text style={[styles.pickedText, { fontSize: font * 1.2 }]}>✓</Text>
          </View>
        )}
        {assigned && (
          <View style={[styles.assigned, { top: 2 }]}>
            <Text style={[styles.assignedText, { fontSize: font }]}>⚔</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  picked: { position: 'absolute', backgroundColor: COLORS.glow, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 4px rgba(0,0,0,0.8)' },
  pickedText: { color: COLORS.bg, fontWeight: 'bold' },
  gearRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  gear: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.5)', boxShadow: '0px 1px 3px rgba(0,0,0,0.8)' },
  gearMore: { backgroundColor: 'rgba(20,17,28,0.92)' },
  gearText: { fontWeight: 'bold' },
  bolt: { position: 'absolute', backgroundColor: COLORS.bg, borderWidth: 2, borderColor: COLORS.gold, alignItems: 'center', justifyContent: 'center' },
  boltText: { color: COLORS.gold, fontWeight: 'bold' },
  assigned: { position: 'absolute', alignSelf: 'center', backgroundColor: COLORS.gold, paddingHorizontal: 3, borderRadius: 2 },
  assignedText: { color: COLORS.bg, fontWeight: 'bold' },
});
