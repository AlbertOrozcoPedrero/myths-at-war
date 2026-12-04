import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { CONFIG } from '../../config';
import { useGame } from '../../store/gameStore';
import { actionLabel, canPlay, cardActions, handTargets } from '../interactions';
import { COLORS } from '../theme';
import { CardFace } from './CardFace';
import { Spotlight, type SpotlightAction } from './Spotlight';

/** How the open hand is laid out: one or two fanned rows that fit the screen. */
function fanLayout(count: number, screenWidth: number) {
  const { handMaxCardWidth, handPerRow, handOverlapShown } = CONFIG.ui;
  const rows = count > handPerRow ? 2 : 1;
  const perRow = Math.ceil(count / rows);
  const avail = screenWidth - 24;
  // Each card shows `handOverlapShown` of its width under the next one.
  const width = Math.floor(Math.min(handMaxCardWidth, avail / (1 + (perRow - 1) * handOverlapShown)));
  const step = perRow > 1 ? Math.min(width + 6, (avail - width) / (perRow - 1)) : 0;
  return { rows, perRow, width, step };
}

/**
 * Your hand, opened big over the board. Tap a card to put it in the spotlight,
 * with what you can do with it. Tap outside to close.
 */
export function HandView() {
  const open = useGame((s) => s.handOpen);
  const spot = useGame((s) => s.handSpot);
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { openHand, spotHand, dispatch, selectHand, setView } = useGame.getState();
  const { width } = useWindowDimensions();
  if (!open) return null;

  const hand = state.players[me].hand;
  const { perRow, width: cardWidth, step } = fanLayout(hand.length, width);
  const rows = [hand.slice(0, perRow), hand.slice(perRow)].filter((r) => r.length > 0);

  const actionsFor = (id: string): SpotlightAction[] => {
    const out: SpotlightAction[] = [];
    if (canPlay(state, me, id))
      for (const a of cardActions(state, me, id))
        out.push({
          // The card's text is right above, so the button just says what it does.
          label: a.type === 'playCard' ? 'Play' : actionLabel(a, state),
          primary: true,
          onPress: () => {
            openHand(false);
            dispatch(a);
          },
        });
    if (handTargets(state, me, id).length > 0)
      out.push({
        label: 'Equip…',
        primary: true,
        onPress: () => {
          openHand(false);
          selectHand(id);
          setView('pantheon'); // equipment targets live in your pantheon
        },
      });
    return out;
  };

  return (
    <Pressable style={styles.scrim} onPress={() => openHand(false)}>
      {!spot && <Text style={styles.hint}>Tap a card to look at it · tap outside to close</Text>}
      <View style={styles.rows}>
        {rows.map((row, r) => {
          const mid = (row.length - 1) / 2;
          return (
            <View key={r} style={[styles.row, { height: cardWidth * CONFIG.ui.cardAspect + 12, width: cardWidth + step * (row.length - 1) }]}>
              {row.map((id, i) => {
                const def = state.defs[state.cards[id].defId];
                const playable = handTargets(state, me, id).length > 0 || canPlay(state, me, id);
                return (
                  <Pressable
                    key={id}
                    onPress={() => spotHand(id)}
                    accessibilityLabel={def.name}
                    style={[
                      styles.slot,
                      {
                        left: i * step,
                        transform: [{ translateY: Math.abs(i - mid) * Math.abs(i - mid) * 2 }, { rotate: `${(i - mid) * 3}deg` }],
                      },
                    ]}
                  >
                    <CardFace def={def} width={cardWidth} glow={playable} />
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </View>
      {/* The whole hand is a carousel: swipe to the next card without closing. */}
      {spot && state.cards[spot] && hand.includes(spot) && (
        <Spotlight
          def={state.defs[state.cards[hand[0]].defId]}
          actions={actionsFor(hand[0])}
          more={hand.slice(1).map((id) => ({ def: state.defs[state.cards[id].defId], actions: actionsFor(id) }))}
          startPage={hand.indexOf(spot)}
          onClose={() => spotHand(null)}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.8)', justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 24, zIndex: 15 },
  hint: { color: COLORS.muted, fontSize: 12, marginBottom: 8 },
  rows: { gap: 4, alignItems: 'center' },
  row: { position: 'relative' },
  slot: { position: 'absolute', top: 0 },
});
