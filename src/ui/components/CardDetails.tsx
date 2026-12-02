import { ScrollView, StyleSheet, Text, View } from "react-native";
import { cardType } from "../../data/catalog";
import type { CardDef } from "../../engine";
import { COLORS, MYTHOLOGY_COLORS } from "../theme";

export interface LiveStats {
  attack: number;
  power: number;
  maxPower: number;
  tired: boolean;
  attachments: { name: string; detail: string }[];
}

const TIMING_LABEL: Record<string, string> = {
  influence: "INFLUENCE",
  confrontation: "CONFRONTATION",
  reveal: "WHEN REVEALED",
  static: "ALWAYS",
};

const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}`;

/** Everything printed on a card. `live` adds in-game numbers (current ATTACK, POWER, attachments). */
export function CardDetails({ def, live }: { def: CardDef; live?: LiveStats }) {
  const stats: [string, string | number][] = [];
  if (def.kind === "character") {
    stats.push(
      ["COST", def.cost],
      ["ATTACK", live ? live.attack : def.attack],
      [
        "POWER",
        live ? `${live.power}/${live.maxPower}` : `max ${def.maxPower}`,
      ],
    );
  } else if (def.kind === "resource") stats.push(["COST", def.cost]);
  else if (def.kind === "equipment") {
    stats.push(["COST", def.cost]);
    if (!def.summon || def.attack !== 0)
      stats.push(["ATTACK", signed(def.attack)]);
    stats.push(["MAX POWER", signed(def.maxPower)]);
  } else if (def.kind === "action")
    stats.push(["COST", def.cost], ["PLAYED IN", def.timing]);
  else if (def.kind === "pantheon")
    stats.push(["RESERVE", def.startingReserve]);

  const notes = [
    def.kind === "action" && def.battle ? "battle action" : null,
    def.kind === "equipment" && def.slot !== "other" ? def.slot : null,
    def.requiresPantheon ? `needs a ${def.mythology} pantheon` : null,
    live?.tired ? "tired" : null,
  ].filter(Boolean);
  const info = def.info ?? {};

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.art,
          { backgroundColor: MYTHOLOGY_COLORS[def.mythology] },
        ]}
      >
        <Text style={styles.initial}>{def.name[0]}</Text>
      </View>
      <Text style={styles.title}>{def.name}</Text>
      <Text style={styles.meta}>
        {cardType(def)} · {def.mythology} · ERA {def.era}
        {info.printedCode ? ` · ${info.printedCode}` : ""}
      </Text>
      {def.traits.length > 0 && (
        <Text style={styles.traits}>{def.traits.join(" · ")}</Text>
      )}
      <View style={styles.stats}>
        {stats.map(([k, v]) => (
          <View key={k} style={styles.stat}>
            <Text style={styles.statKey}>{k}</Text>
            <Text style={styles.statValue}>{v}</Text>
          </View>
        ))}
      </View>
      {notes.length > 0 && <Text style={styles.meta}>{notes.join(" · ")}</Text>}
      <ScrollView style={styles.textBox} contentContainerStyle={{ gap: 8 }}>
        {(def.abilities ?? []).length === 0 && (
          <Text style={styles.muted}>No abilities.</Text>
        )}
        {(def.abilities ?? []).map((a, i) => (
          <Text key={i} style={styles.text}>
            {a.timing !== "static" || def.kind === "event" ? (
              <Text style={styles.timing}>{TIMING_LABEL[a.timing]}: </Text>
            ) : null}
            {a.text}
          </Text>
        ))}
        {live?.attachments.map((a, i) => (
          <Text key={`a${i}`} style={styles.attachment}>
            + {a.name} {a.detail}
          </Text>
        ))}
        {info.flavor ? <Text style={styles.flavor}>{info.flavor}</Text> : null}
        {info.artist ? (
          <Text style={styles.muted}>Art: {info.artist}</Text>
        ) : null}
        {info.verify ? (
          <Text style={styles.verify}>Check: {info.verify}</Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  art: { height: 150, alignItems: "center", justifyContent: "center" },
  initial: { color: COLORS.bg, fontSize: 60, fontWeight: "bold" },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
  },
  meta: { color: COLORS.muted, fontSize: 12, textAlign: "center" },
  traits: {
    color: COLORS.gold,
    fontSize: 11,
    textAlign: "center",
    letterSpacing: 1,
  },
  stats: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    flexWrap: "wrap",
  },
  stat: { alignItems: "center" },
  statKey: { color: COLORS.muted, fontSize: 10 },
  statValue: { color: COLORS.gold, fontSize: 18, fontWeight: "bold" },
  textBox: { maxHeight: 220, backgroundColor: COLORS.bg, padding: 10 },
  text: { color: COLORS.text, fontSize: 13, lineHeight: 19 },
  timing: { color: COLORS.gold, fontWeight: "bold" },
  attachment: { color: COLORS.gold, fontSize: 12 },
  flavor: { color: COLORS.muted, fontSize: 12, fontStyle: "italic" },
  muted: { color: COLORS.muted, fontSize: 11 },
  verify: { color: COLORS.opponent, fontSize: 11 },
});
