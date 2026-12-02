import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import type { GameState, PlayerId } from '../../engine';
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from '../theme';

interface Props {
  state: GameState;
  me: PlayerId;
  playable: boolean;
}

/** Your hand as a fanned row of card tops. Taller in phases where you can play cards. */
export function HandShelf({ state, me, playable }: Props) {
  const hand = state.players[me].hand;
  const height = playable ? CONFIG.ui.handShelfHeight.playable : CONFIG.ui.handShelfHeight.idle;
  const mid = (hand.length - 1) / 2;
  return (
    <View style={[styles.shelf, { height }]}>
      {hand.map((id, i) => {
        const def = state.defs[state.cards[id].defId];
        return (
          <View
            key={id}
            style={[
              styles.card,
              { height: height + 10, marginLeft: i === 0 ? 0 : -12, transform: [{ rotate: `${(i - mid) * 3}deg` }] },
            ]}
          >
            <View style={[styles.stripe, { backgroundColor: MYTHOLOGY_COLORS[def.mythology] }]} />
            <Text numberOfLines={1} style={styles.name}>
              {def.name}
            </Text>
          </View>
        );
      })}
      {hand.length === 0 && <Text style={styles.empty}>No cards in hand</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', overflow: 'hidden', paddingTop: 6, backgroundColor: COLORS.bg },
  card: { width: 52, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panelHigh, padding: 2 },
  stripe: { height: 6, marginBottom: 2 },
  name: { color: COLORS.text, fontSize: 8 },
  empty: { color: COLORS.muted, fontSize: 11, alignSelf: 'center' },
});
