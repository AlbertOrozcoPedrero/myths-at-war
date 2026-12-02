import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { attackOf, maxPowerOf } from '../../engine';
import { useGame } from '../../store/gameStore';
import { actionLabel, cardActions } from '../interactions';
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from '../theme';

/** Dimmed layer that closes on tap outside its content. */
function Scrim({ onClose, children, align = 'center' }: { onClose: () => void; children: React.ReactNode; align?: 'center' | 'flex-end' }) {
  return (
    <Pressable style={[styles.scrim, { justifyContent: align }]} onPress={onClose}>
      <Pressable onPress={() => {}} style={align === 'flex-end' ? styles.sheet : styles.dialog}>
        {children}
      </Pressable>
    </Pressable>
  );
}

function Button({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.button, primary && styles.primary, pressed && styles.pressed]}>
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

/** Options for a card you tapped (built from legal actions). */
export function ActionMenu() {
  const id = useGame((s) => s.menuCard);
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch, openMenu, inspect } = useGame.getState();
  if (!id) return null;
  const def = state.defs[state.cards[id].defId];
  return (
    <Scrim onClose={() => openMenu(null)} align="flex-end">
      <Text style={styles.title}>{def.name}</Text>
      {cardActions(state, me, id).map((a, i) => (
        <Button key={i} label={actionLabel(a)} onPress={() => dispatch(a)} primary />
      ))}
      <Button label="View card" onPress={() => inspect(id)} />
      <Button label="Cancel" onPress={() => openMenu(null)} />
    </Scrim>
  );
}

/** The full card: the only place card text is shown. */
export function CardView() {
  const id = useGame((s) => s.inspecting);
  const state = useGame((s) => s.game);
  const { inspect } = useGame.getState();
  if (!id) return null;
  const c = state.cards[id];
  const def = state.defs[c.defId];

  const stats: [string, string | number][] = [];
  if (def.kind === 'character') {
    stats.push(['ATTACK', attackOf(state, id)], ['POWER', `${c.power} / ${maxPowerOf(state, id)}`], ['COST', def.cost]);
  } else if (def.kind === 'resource') stats.push(['COST', def.cost]);
  else if (def.kind === 'equipment') {
    stats.push(['COST', def.cost], ['ATTACK', `${def.attack >= 0 ? '+' : ''}${def.attack}`], ['MAX POWER', `${def.maxPower >= 0 ? '+' : ''}${def.maxPower}`]);
  } else if (def.kind === 'action') stats.push(['COST', def.cost], ['TIMING', def.timing]);
  else if (def.kind === 'pantheon') stats.push(['RESERVE', def.startingReserve]);

  const notes = [
    def.kind === 'equipment' && def.slot !== 'other' ? def.slot : null,
    def.kind === 'equipment' && def.summon ? 'summon · SUMMONERs only' : null,
    def.kind === 'equipment' && def.godsOnly ? 'gods only' : null,
    def.unique ? 'unique' : null,
    c.tired ? 'tired' : null,
  ].filter(Boolean);

  return (
    <Scrim onClose={() => inspect(null)}>
      <View style={[styles.bigArt, { backgroundColor: MYTHOLOGY_COLORS[def.mythology] }]}>
        <Text style={styles.bigInitial}>{def.name[0]}</Text>
      </View>
      <Text style={styles.title}>{def.name}</Text>
      <Text style={styles.meta}>
        {def.kind} · {def.mythology} · ERA {def.era}
      </Text>
      {def.traits.length > 0 && <Text style={styles.traits}>{def.traits.join(' · ')}</Text>}
      <View style={styles.stats}>
        {stats.map(([k, v]) => (
          <View key={k} style={styles.stat}>
            <Text style={styles.statKey}>{k}</Text>
            <Text style={styles.statValue}>{v}</Text>
          </View>
        ))}
      </View>
      {notes.length > 0 && <Text style={styles.meta}>{notes.join(' · ')}</Text>}
      <ScrollView style={styles.textBox}>
        <Text style={styles.text}>{def.text ?? 'No card text.'}</Text>
        {c.attachments.map((a) => {
          const ad = state.defs[state.cards[a].defId];
          return (
            <Text key={a} style={styles.attachment}>
              + {ad.name}
              {ad.kind === 'equipment' ? `  (ATK ${ad.attack >= 0 ? '+' : ''}${ad.attack}, MAX ${ad.maxPower >= 0 ? '+' : ''}${ad.maxPower})` : ''}
            </Text>
          );
        })}
      </ScrollView>
      <Button label="Close" onPress={() => inspect(null)} />
    </Scrim>
  );
}

/** Setup and end-of-game choices that need the whole screen's attention. */
export function PhasePrompt() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch, newGame } = useGame.getState();

  if (state.phase === 'offer') {
    const offered = state.offers[me] !== null;
    return (
      <View style={styles.inline}>
        <Text style={styles.title}>Secret POWER offer</Text>
        <Text style={styles.body}>
          Your offer goes to your opponent's reserve. The higher offer chooses who plays first.
        </Text>
        {offered ? (
          <Text style={styles.meta}>Waiting for the opponent…</Text>
        ) : (
          <View style={styles.row}>
            {Array.from({ length: CONFIG.setup.offerMax - CONFIG.setup.offerMin + 1 }, (_, i) => CONFIG.setup.offerMin + i).map((n) => (
              <Button key={n} label={String(n)} onPress={() => dispatch({ type: 'offer', player: me, amount: n })} primary />
            ))}
          </View>
        )}
      </View>
    );
  }

  if (state.phase === 'chooseFirst') {
    const mine = state.chooser === me;
    return (
      <View style={styles.inline}>
        <Text style={styles.title}>Offers: you {state.offers[me]} · them {state.offers[me === 0 ? 1 : 0]}</Text>
        {mine ? (
          <View style={styles.row}>
            <Button label="Play first" onPress={() => dispatch({ type: 'chooseFirst', player: me, goFirst: true })} primary />
            <Button label="Play second" onPress={() => dispatch({ type: 'chooseFirst', player: me, goFirst: false })} />
          </View>
        ) : (
          <Text style={styles.meta}>The opponent chooses who starts…</Text>
        )}
      </View>
    );
  }

  if (state.phase === 'gameOver') {
    const text = state.winner === 'draw' ? 'Draw' : state.winner === me ? 'Victory' : 'Defeat';
    return (
      <View style={styles.inline}>
        <Text style={[styles.title, { fontSize: 28, color: state.winner === me ? COLORS.gold : COLORS.text }]}>{text}</Text>
        <Button label="New game" onPress={() => newGame()} primary />
      </View>
    );
  }
  return null;
}

/** Short-lived message when a move isn't allowed. */
export function Toast() {
  const error = useGame((s) => s.error);
  if (!error) return null;
  return (
    <View pointerEvents="none" style={styles.toast}>
      <Text style={styles.toastText}>{error}</Text>
    </View>
  );
}

/** The latest thing that happened, in one line. */
export function EventLine() {
  const last = useGame((s) => s.game.log[s.game.log.length - 1]);
  return (
    <Text numberOfLines={1} style={styles.event}>
      {last ? last.replace(/^P0 (\w+?)s\b/, 'You $1').replace(/^P0/, 'You').replace(/^P1/, 'Opponent') : ' '}
    </Text>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.72)', alignItems: 'center', padding: 16, zIndex: 10 },
  dialog: { width: '100%', maxWidth: 360, maxHeight: '92%', backgroundColor: COLORS.panel, ...PIXEL_BORDER, borderColor: COLORS.gold, padding: 14, gap: 8 },
  sheet: { width: '100%', maxWidth: 420, backgroundColor: COLORS.panel, ...PIXEL_BORDER, borderColor: COLORS.border, padding: 14, gap: 8 },
  inline: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.82)', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, zIndex: 5 },
  title: { color: COLORS.text, fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  body: { color: COLORS.text, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  meta: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
  traits: { color: COLORS.gold, fontSize: 11, textAlign: 'center', letterSpacing: 1 },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  button: { ...PIXEL_BORDER, borderColor: COLORS.border, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', backgroundColor: COLORS.panelHigh },
  primary: { borderColor: COLORS.gold },
  pressed: { backgroundColor: COLORS.border },
  buttonText: { color: COLORS.text, fontSize: 14 },
  primaryText: { color: COLORS.gold, fontWeight: 'bold' },
  bigArt: { height: 160, alignItems: 'center', justifyContent: 'center' },
  bigInitial: { color: COLORS.bg, fontSize: 64, fontWeight: 'bold' },
  stats: { flexDirection: 'row', justifyContent: 'center', gap: 16, flexWrap: 'wrap' },
  stat: { alignItems: 'center' },
  statKey: { color: COLORS.muted, fontSize: 10 },
  statValue: { color: COLORS.gold, fontSize: 18, fontWeight: 'bold' },
  textBox: { maxHeight: 140, backgroundColor: COLORS.bg, padding: 8 },
  text: { color: COLORS.text, fontSize: 13, lineHeight: 19 },
  attachment: { color: COLORS.gold, fontSize: 12, marginTop: 6 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 120, backgroundColor: COLORS.panelHigh, ...PIXEL_BORDER, borderColor: COLORS.opponent, padding: 10, zIndex: 20 },
  toastText: { color: COLORS.text, fontSize: 13, textAlign: 'center' },
  event: { color: COLORS.muted, fontSize: 11, textAlign: 'center', height: 18, paddingHorizontal: 12 },
});
