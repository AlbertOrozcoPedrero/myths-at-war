import { StyleSheet, Text, View } from "react-native";
import { cardType } from "../../data/catalog";
import type { CardDef } from "../../engine";
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from "../theme";

/** A card shown from its definition (collection, deck lists): art, name, cost and stats. */
export function CardFace({ def, width }: { def: CardDef; width: number }) {
  const cost = "cost" in def ? def.cost : null;
  const type = cardType(def);
  let stats: string | null = null;
  if (def.kind === "character") stats = `⚔${def.attack}  ✦${def.maxPower}`;
  else if (def.kind === "equipment")
    stats =
      `${def.attack ? `⚔${def.attack >= 0 ? "+" : ""}${def.attack} ` : ""}${def.maxPower ? `✦${def.maxPower >= 0 ? "+" : ""}${def.maxPower}` : ""}`.trim() ||
      null;
  else if (def.kind === "pantheon") stats = `reserve ${def.startingReserve}`;

  return (
    <View style={[styles.card, { width, height: width * 1.4 }]}>
      <View
        style={[
          styles.art,
          { backgroundColor: MYTHOLOGY_COLORS[def.mythology] },
        ]}
      >
        <Text style={[styles.initial, { fontSize: width * 0.3 }]}>
          {def.name[0]}
        </Text>
        {cost !== null && (
          <View style={styles.cost}>
            <Text style={styles.costText}>{cost}</Text>
          </View>
        )}
      </View>
      <Text numberOfLines={1} style={styles.name}>
        {def.name}
      </Text>
      <Text numberOfLines={1} style={styles.meta}>
        {stats ?? type}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...PIXEL_BORDER,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panelHigh,
    padding: 3,
  },
  art: { flex: 1, alignItems: "center", justifyContent: "center" },
  initial: { color: COLORS.bg, fontWeight: "bold" },
  cost: {
    position: "absolute",
    top: 2,
    left: 2,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  costText: { color: COLORS.gold, fontSize: 11, fontWeight: "bold" },
  name: { color: COLORS.text, fontSize: 10, fontWeight: "bold", marginTop: 3 },
  meta: { color: COLORS.muted, fontSize: 10 },
});
