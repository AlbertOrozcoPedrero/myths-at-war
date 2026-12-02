import { Pressable, StyleSheet, Text, View } from "react-native";
import { CONFIG } from "../../config";
import { useGame } from "../../store/gameStore";
import { handTargets } from "../interactions";
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from "../theme";

/**
 * Your hand as a fanned row of card tops. Tap a playable card to pick it
 * (the board travels to its targets); long press to read it.
 */
export function HandShelf() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const selected = useGame((s) => s.selectedHand);
  const { selectHand, inspect, setView } = useGame.getState();

  const hand = state.players[me].hand;
  const height = CONFIG.ui.handShelfHeight;
  const mid = (hand.length - 1) / 2;

  const press = (id: string) => {
    if (selected === id) return selectHand(null);
    if (handTargets(state, me, id).length === 0) return inspect(id);
    selectHand(id);
    setView("pantheon"); // equipment targets live in your pantheon
  };

  return (
    <View style={[styles.shelf, { height }]}>
      {hand.map((id, i) => {
        const def = state.defs[state.cards[id].defId];
        const playable = handTargets(state, me, id).length > 0;
        const isSelected = selected === id;
        return (
          <Pressable
            key={id}
            onPress={() => press(id)}
            onLongPress={() => inspect(id)}
            delayLongPress={300}
            style={[
              styles.card,
              {
                height: height + 10,
                marginLeft: i === 0 ? 0 : -12,
                borderColor:
                  isSelected || playable ? COLORS.gold : COLORS.border,
                transform: [
                  { translateY: isSelected ? -6 : 0 },
                  { rotate: `${(i - mid) * 3}deg` },
                ],
                zIndex: isSelected ? 1 : 0,
              },
            ]}
          >
            <View
              style={[
                styles.stripe,
                { backgroundColor: MYTHOLOGY_COLORS[def.mythology] },
              ]}
            />
            <Text numberOfLines={2} style={styles.name}>
              {def.name}
            </Text>
          </Pressable>
        );
      })}
      {hand.length === 0 && <Text style={styles.empty}>No cards in hand</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-start",
    overflow: "hidden",
    paddingTop: 8,
    backgroundColor: COLORS.bg,
  },
  card: {
    width: 52,
    ...PIXEL_BORDER,
    backgroundColor: COLORS.panelHigh,
    padding: 2,
  },
  stripe: { height: 6, marginBottom: 2 },
  name: { color: COLORS.text, fontSize: 8 },
  empty: { color: COLORS.muted, fontSize: 11, alignSelf: "center" },
});
