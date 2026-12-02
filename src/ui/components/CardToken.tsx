import { StyleSheet, Text, View } from "react-native";
import { attackOf, maxPowerOf, type GameState } from "../../engine";
import { detailFor } from "../fit";
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from "../theme";

interface Props {
  state: GameState;
  id: string;
  width: number;
  height: number;
  /** Side color: who owns it. */
  sideColor: string;
  /** Something can be done with it right now. */
  highlight?: boolean;
  /** Chosen to go to battle. */
  assigned?: boolean;
}

/**
 * A card on the board: art, ATTACK and POWER only. Card text never shows here.
 * Shows less as it gets smaller (see detailFor).
 */
export function CardToken({
  state,
  id,
  width,
  height,
  sideColor,
  highlight,
  assigned,
}: Props) {
  const c = state.cards[id];
  const def = state.defs[c.defId];
  const detail = detailFor(width);
  const isCharacter = def.kind === "character";
  const art = MYTHOLOGY_COLORS[def.mythology];

  return (
    <View
      style={[
        styles.card,
        { width, height, borderColor: highlight ? COLORS.gold : sideColor },
        c.tired && styles.tired,
      ]}
    >
      <View style={[styles.art, { backgroundColor: art }]}>
        {detail !== "small" && (
          <Text style={[styles.initial, { fontSize: width * 0.32 }]}>
            {def.name[0]}
          </Text>
        )}
      </View>
      {detail === "large" && (
        <Text numberOfLines={1} style={styles.name}>
          {def.name}
        </Text>
      )}
      {isCharacter ? (
        <View style={styles.stats}>
          <Text style={[styles.stat, { color: COLORS.opponent }]}>
            ⚔{attackOf(state, id)}
          </Text>
          {detail !== "small" && (
            <Text style={[styles.stat, { color: COLORS.gold }]}>
              {c.power}
              {detail === "large" ? `/${maxPowerOf(state, id)}` : ""}
            </Text>
          )}
        </View>
      ) : (
        detail !== "small" && <Text style={styles.kind}>{def.kind}</Text>
      )}
      {c.attachments.length > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>+{c.attachments.length}</Text>
        </View>
      )}
      {detail === "small" && isCharacter && c.power > 0 && (
        <View style={styles.powerPip} />
      )}
      {assigned && (
        <View style={styles.assigned}>
          <Text style={styles.assignedText}>⚔</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...PIXEL_BORDER,
    backgroundColor: COLORS.panelHigh,
    overflow: "hidden",
    padding: 2,
  },
  tired: { opacity: 0.45 },
  art: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 1,
  },
  initial: { color: COLORS.bg, fontWeight: "bold" },
  name: { color: COLORS.text, fontSize: 9, marginTop: 2 },
  stats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 1,
  },
  stat: { fontSize: 10, fontWeight: "bold" },
  kind: { color: COLORS.muted, fontSize: 9, textAlign: "center" },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 2,
  },
  badgeText: { color: COLORS.gold, fontSize: 9 },
  assigned: {
    position: "absolute",
    top: 2,
    left: 2,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 3,
  },
  assignedText: { color: COLORS.bg, fontSize: 10, fontWeight: "bold" },
  powerPip: {
    position: "absolute",
    bottom: 3,
    right: 3,
    width: 5,
    height: 5,
    backgroundColor: COLORS.gold,
  },
});
