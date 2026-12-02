import { StyleSheet, Text, View } from "react-native";
import type { GameState, Oracle } from "../../engine";
import { detailFor } from "../fit";
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from "../theme";

interface Props {
  state: GameState;
  oracle: Oracle;
  width: number;
  height: number;
  sideColor: string;
  highlight?: boolean;
}

/** One oracle: the face-up top card (with POWER / COST) or a face-down back, plus a depth edge and count. */
export function OraclePile({
  state,
  oracle,
  width,
  height,
  sideColor,
  highlight,
}: Props) {
  const detail = detailFor(width);
  const depth = Math.min(3, oracle.cards.length - 1);
  const edge = 2;
  const cardW = width - depth * edge;
  const cardH = height - depth * edge;
  const topId = oracle.cards[0];
  const top = topId ? state.cards[topId] : null;
  const def = top ? state.defs[top.defId] : null;
  const cost =
    def && (def.kind === "character" || def.kind === "resource")
      ? def.cost
      : null;

  return (
    <View style={{ width, height }}>
      {Array.from({ length: depth }, (_, i) => (
        <View
          key={i}
          style={[
            styles.edge,
            {
              width: cardW,
              height: cardH,
              left: (depth - i) * edge,
              top: (depth - i) * edge,
            },
          ]}
        />
      ))}
      <View
        style={[
          styles.card,
          {
            width: cardW,
            height: cardH,
            borderColor: highlight ? COLORS.gold : sideColor,
          },
        ]}
      >
        {oracle.revealed && top && def ? (
          <>
            <View
              style={[
                styles.art,
                { backgroundColor: MYTHOLOGY_COLORS[def.mythology] },
              ]}
            >
              {detail !== "small" && (
                <Text style={[styles.initial, { fontSize: cardW * 0.3 }]}>
                  {def.name[0]}
                </Text>
              )}
            </View>
            {detail === "large" && (
              <Text numberOfLines={1} style={styles.name}>
                {def.name}
              </Text>
            )}
            {cost !== null && (
              <Text style={styles.progress}>
                {top.power}/{cost}
              </Text>
            )}
          </>
        ) : (
          <View style={styles.back}>
            <Text style={styles.backMark}>
              {oracle.cards.length > 0 ? "?" : ""}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.count}>
        <Text style={styles.countText}>{oracle.cards.length}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: {
    position: "absolute",
    ...PIXEL_BORDER,
    borderColor: COLORS.border,
    backgroundColor: COLORS.cardBack,
  },
  card: {
    position: "absolute",
    left: 0,
    top: 0,
    ...PIXEL_BORDER,
    backgroundColor: COLORS.panelHigh,
    padding: 2,
    overflow: "hidden",
  },
  art: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 1,
  },
  initial: { color: COLORS.bg, fontWeight: "bold" },
  name: { color: COLORS.text, fontSize: 9, marginTop: 2 },
  progress: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: "bold",
    textAlign: "center",
  },
  back: {
    flex: 1,
    backgroundColor: COLORS.cardBack,
    alignItems: "center",
    justifyContent: "center",
  },
  backMark: { color: COLORS.border, fontSize: 18, fontWeight: "bold" },
  count: {
    position: "absolute",
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  countText: { color: COLORS.muted, fontSize: 9 },
});
