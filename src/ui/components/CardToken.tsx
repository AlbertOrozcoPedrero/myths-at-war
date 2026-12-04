import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { attackOf, maxPowerOf, type GameState } from '../../engine';
import { COLORS } from '../theme';
import { CardFace, chipFont } from './CardFace';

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
  /** Equipment on it whose ability you can use now: its tab pulses and the unit gets a ϟ. */
  usableGear?: string[];
  /** Faded: you're picking a target and this card isn't one. */
  dim?: boolean;
}

/**
 * A card on the board: full art with live ATTACK and POWER in the corners.
 * A character's equipment sits behind it, each card sticking out above as a
 * tab (character + equipment = a "unit"). Names and text show only in the spotlight.
 */
export function CardToken({ state, id, width, height, highlight, picked, assigned, usableGear = [], dim }: Props) {
  const c = state.cards[id];
  const def = state.defs[c.defId];
  const live = def.kind === 'character' ? { attack: attackOf(state, id), power: c.power, maxPower: maxPowerOf(state, id) } : undefined;
  const { gearTabFraction, gearTabsShown, cardAspect } = CONFIG.ui;

  // Usable equipment goes to the front tabs so its glow always shows.
  const gear = [...c.attachments].sort((a, b) => Number(usableGear.includes(b)) - Number(usableGear.includes(a)));
  const tabs = gear.slice(0, gearTabsShown);
  // Shrink the character so the unit (card + tabs) fits in the same slot.
  const cardH = Math.min(height, width * cardAspect) / (1 + tabs.length * gearTabFraction);
  const cardW = Math.floor(cardH / cardAspect);
  const tab = cardH * gearTabFraction;
  const font = chipFont(cardW);
  const shift = Math.max(2, Math.round(cardW * 0.05)); // each tab further back sits a little more to the right

  const { tiredTiltDeg, tiredScale, tiredOpacity, dimOpacity } = CONFIG.ui;
  // A tired card leans over (and shrinks a little so the lean still fits its spot). Only that card:
  // equipment on a tired character isn't tired and can still be used.
  const tiredStyle = (cardId: string) => (state.cards[cardId].tired ? { transform: [{ rotate: `${tiredTiltDeg}deg` }, { scale: tiredScale }], opacity: tiredOpacity } : null);
  return (
    <View style={[{ width, height, alignItems: 'center', justifyContent: 'flex-end' }, dim && { opacity: dimOpacity }]}>
      <View style={{ width: cardW, height: cardH + tabs.length * tab }}>
        {/* Back to front: the last tab is furthest back and highest. */}
        {tabs
          .map((g, k) => ({ g, k }))
          .reverse()
          .map(({ g, k }) => (
            <CardFace
              key={g}
              def={state.defs[state.cards[g].defId]}
              width={cardW}
              glow={usableGear.includes(g)}
              style={[{ position: 'absolute', top: (tabs.length - 1 - k) * tab, left: k * shift }, tiredStyle(g)]}
            />
          ))}
        <View style={[{ position: 'absolute', top: tabs.length * tab, left: 0 }, tiredStyle(id)]}>
          <CardFace def={def} width={cardW} live={live} glow={highlight && !picked} />
        </View>
        {gear.length > tabs.length && (
          <View style={[styles.more, { top: 0, right: -shift * 2 }]}>
            <Text style={[styles.moreText, { fontSize: font }]}>×{gear.length}</Text>
          </View>
        )}
        {usableGear.length > 0 && (
          <View style={[styles.bolt, { width: font * 1.8, height: font * 1.8, borderRadius: font * 0.9, right: -font * 0.4, bottom: -font * 0.4 }]}>
            <Text style={[styles.boltText, { fontSize: font }]}>ϟ</Text>
          </View>
        )}
        {picked && (
          <View style={[styles.picked, { top: tabs.length * tab + cardH / 2 - font, width: font * 2, height: font * 2, borderRadius: font, left: cardW / 2 - font }]}>
            <Text style={[styles.pickedText, { fontSize: font * 1.2 }]}>✓</Text>
          </View>
        )}
        {assigned && (
          <View style={[styles.assigned, { top: tabs.length * tab + 2 }]}>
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
  more: { position: 'absolute', backgroundColor: 'rgba(20,17,28,0.88)', paddingHorizontal: 3, borderRadius: 2 },
  moreText: { color: COLORS.text, fontWeight: 'bold' },
  bolt: { position: 'absolute', backgroundColor: COLORS.bg, borderWidth: 2, borderColor: COLORS.gold, alignItems: 'center', justifyContent: 'center' },
  boltText: { color: COLORS.gold, fontWeight: 'bold' },
  assigned: { position: 'absolute', alignSelf: 'center', backgroundColor: COLORS.gold, paddingHorizontal: 3, borderRadius: 2 },
  assignedText: { color: COLORS.bg, fontWeight: 'bold' },
});
