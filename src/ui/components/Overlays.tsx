import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CONFIG } from '../../config';
import { ownAttack, characterDef, locate, ownMaxPower, phaseOfLine, type Action, type GameState, type PlayerId } from '../../engine';
import { useGame } from '../../store/gameStore';
import { actionLabel, cardActions, cardButtons, isHandPick, type CardButton, isMultiPick, offBoardOptions } from '../interactions';
import { COLORS, PIXEL_BORDER } from '../theme';
import { Spotlight, type SpotlightAction } from './Spotlight';
import { SpotlightCard, type AbilityUse } from './SpotlightCard';
import { PixelButton } from './PixelButton';
import { UnitFan } from './UnitFan';
import { leaveGame } from '../leaveGame';

/** Dimmed layer that closes on tap outside its content. */
export function Scrim({ onClose, children, align = 'center' }: { onClose: () => void; children: React.ReactNode; align?: 'center' | 'flex-end' }) {
  return (
    <Pressable style={[styles.scrim, { justifyContent: align }]} onPress={onClose}>
      <Pressable onPress={() => {}} style={align === 'flex-end' ? styles.sheet : styles.dialog}>
        {children}
      </Pressable>
    </Pressable>
  );
}

const Button = PixelButton;

/** Options for a card you tapped (built from legal actions). */
export function ActionMenu() {
  const id = useGame((s) => s.menuCard);
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch, openMenu, inspect } = useGame.getState();
  if (!id || !state.cards[id]) return null; // a destroyed token has no card any more
  const def = state.defs[state.cards[id].defId];
  // A character fans its unit out over the board instead (with its buttons next to it).
  if (def.kind === 'character') return <UnitFan id={id} />;
  return (
    <Scrim onClose={() => openMenu(null)} align="flex-end">
      <Text style={styles.title}>{def.name}</Text>
      {cardActions(state, me, id).map((a, i) => (
        <Button key={i} label={actionLabel(a, state)} onPress={() => dispatch(a)} primary />
      ))}
      <Button label="View card" onPress={() => inspect(id)} />
      <Button label="Cancel" onPress={() => openMenu(null)} />
    </Scrim>
  );
}

/**
 * The full card in the spotlight: the only place card text is shown. A
 * character with equipment shows as a carousel of its unit, each card with
 * what you can do with it.
 */
export function CardView() {
  const id = useGame((s) => s.inspecting);
  const startPage = useGame((s) => s.inspectingPage);
  const fromLog = useGame((s) => s.inspectingLog);
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { inspect, inspectLog, dispatch, openMenu } = useGame.getState();
  if (fromLog) {
    // A play log line: the card that acted and its targets, as a carousel. A card still in play (as the same card)
    // shows its numbers now; one hidden or gone shows as it was printed. Nothing to do with them from here.
    const pages = fromLog.cards
      .filter((c) => state.defs[c.def])
      .map((c) => {
        const inPlay = state.players.some((pl) => pl.pantheon.includes(c.id) || pl.battlefield.includes(c.id)) && state.cards[c.id]?.defId === c.def;
        const live = inPlay && characterDef(state, c.id) ? { attack: ownAttack(state, c.id), power: state.cards[c.id].power, maxPower: ownMaxPower(state, c.id) } : undefined;
        return { def: state.defs[c.def], live };
      });
    if (pages.length === 0) return null;
    const [first, ...rest] = pages;
    return <Spotlight def={first.def} live={first.live} more={rest} startPage={Math.min(fromLog.start, pages.length - 1)} onClose={() => inspectLog(null)} />;
  }
  if (!id || !state.cards[id]) return null;
  const c = state.cards[id];
  const def = state.defs[c.defId];
  const isCharacter = def.kind === 'character';
  const live = isCharacter ? { attack: ownAttack(state, id), power: c.power, maxPower: ownMaxPower(state, id) } : undefined;
  const choosing = !!state.pending;
  const unitActions = choosing ? [] : cardActions(state, me, id);
  const go = (a: Action) => {
    inspect(null);
    openMenu(null); // the unit fan behind it, if it was opened from there
    dispatch(a);
  };
  // An ability with its printed text is used by tapping that text on the card (the user's design, 2026-12-08: it
  // saves the room of a button each); greyed when it can't be used now. Only the rest are buttons under the card.
  const buttonsOf = (card: string) => cardButtons(state, me, card, unitActions.filter((a) => 'card' in a && a.card === card));
  const onText = (card: string, b: CardButton) => b.kind === 'use' && b.ability !== undefined && !!state.defs[state.cards[card].defId].abilities?.[b.ability];
  const usesFor = (card: string): (AbilityUse | undefined)[] | undefined => {
    if (state.cards[card].owner !== me) return undefined;
    const out: (AbilityUse | undefined)[] = [];
    for (const b of buttonsOf(card)) if (onText(card, b)) out[b.ability!] = b.action ? { onPress: () => go(b.action!) } : {};
    return out;
  };
  const actionsFor = (card: string): SpotlightAction[] => {
    // Every other button the card has (Meditate…), greyed when it can't be used now (`cardButtons`: never hidden).
    // A Use left here (a gained ability, equipment with none) just says Use; others say what they do.
    return buttonsOf(card).filter((b) => !onText(card, b) && !(b.kind === 'use' && !b.action && b.ability === undefined)).map((b): SpotlightAction => {
      const a = b.action;
      const use = b.useNo ? `Use ${b.useNo}` : 'Use';
      // The same label whether it can be used now or not: the character's buttons say what they do (greyed or
      // not), a piece's just say Use (its text is on the card right above).
      const said = a ?? (b.kind === 'use' && b.ability !== undefined ? ({ type: 'useAbility', player: me, card, ability: b.ability } as const) : b.kind === 'meditate' ? ({ type: 'meditate', player: me, card } as const) : null);
      return {
        label: said && (card === id || b.kind !== 'use') ? actionLabel(said, state) : b.kind === 'meditate' ? 'Meditate' : use,
        primary: !!a,
        disabled: !a,
        onPress: () => {
          if (a) go(a);
        },
      };
    });
  };
  // A square is marked for an ability you can use now (Meditate doesn't count: every ready character can).
  const usableNow = (card: string) => unitActions.some((a) => a.type === 'useAbility' && a.card === card);
  const more = c.attachments.map((g) => ({ def: state.defs[state.cards[g].defId], actions: actionsFor(g), mark: usableNow(g), uses: usesFor(g) }));
  return (
    <Spotlight
      key={`${id}-${startPage}`}
      def={def}
      live={live}
      actions={actionsFor(id)}
      uses={usesFor(id)}
      mark={c.attachments.length > 0 && usableNow(id)}
      more={more}
      startPage={Math.min(startPage, c.attachments.length)}
      onClose={() => inspect(null)}
    />
  );
}

/** Setup and end-of-game choices that need the whole screen's attention. */
export function PhasePrompt() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch, rematch } = useGame.getState();

  const pending = state.pending;
  if (pending?.player === me && pending.labels) {
    const source = state.defs[state.cards[pending.source].defId];
    return (
      <View style={styles.inline}>
        <Text style={styles.meta}>{source.name}</Text>
        <Text style={styles.title}>{pending.prompt}</Text>
        {pending.reveal?.map((id) => (
          <View key={id} style={styles.reveal}>
            <SpotlightCard def={state.defs[state.cards[id].defId]} width={CONFIG.ui.revealCardWidth} />
          </View>
        ))}
        {pending.labels.length > CONFIG.ui.maxInlineOptions ? (
          <SearchList labels={pending.labels} onPick={(option) => dispatch({ type: 'chooseOption', player: me, option })} />
        ) : (
          <View style={styles.row}>
            {pending.labels.map((label, option) => (
              <Button key={option} label={label} onPress={() => dispatch({ type: 'chooseOption', player: me, option })} primary={option === 0} />
            ))}
          </View>
        )}
      </View>
    );
  }

  if (state.phase === 'gameOver') {
    const text = state.winner === 'draw' ? 'Draw' : state.winner === me ? 'Victory' : 'Defeat';
    return (
      <View style={styles.inline}>
        <Text style={[styles.title, { fontSize: 28, color: state.winner === me ? COLORS.gold : COLORS.text }]}>{text}</Text>
        <View style={styles.row}>
          {useGame.getState().setup.opponent === 'online' && me !== 0 ? (
            <Text style={styles.body}>The host can start a rematch.</Text>
          ) : (
            <Button label="Rematch" onPress={() => rematch()} primary />
          )}
          <Button label="Main menu" onPress={() => leaveGame('menu')} />
        </View>
      </View>
    );
  }
  return null;
}

/** A long list of options (naming a card for Yoni) with a search box. */
function SearchList({ labels, onPick }: { labels: string[]; onPick: (option: number) => void }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toUpperCase();
  const shown = labels.map((label, i) => ({ label, i })).filter((x) => !q || x.label.toUpperCase().includes(q));
  return (
    <View style={styles.search}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search a name"
        placeholderTextColor={COLORS.muted}
        autoCapitalize="characters"
        autoCorrect={false}
        style={styles.searchInput}
      />
      <ScrollView style={styles.searchList} keyboardShouldPersistTaps="handled">
        {shown.map(({ label, i }) => (
          <Button key={i} label={label} onPress={() => onPick(i)} />
        ))}
      </ScrollView>
    </View>
  );
}

/** Where an off-board card is, in a few words. */
function placeOf(state: GameState, me: number, id: string): string {
  const at = locate(state, id);
  const whose = 'owner' in at ? (at.owner === me ? 'your' : "opponent's") : '';
  switch (at.zone) {
    case 'hand':
      return `${whose} hand`;
    case 'godsDiscard':
    case 'designDiscard':
      return `${whose} discard`;
    case 'oracle':
      return `${whose} oracle`;
    case 'designDeck':
      return `${whose} deck`;
    default:
      return '';
  }
}

/** Picks cards that aren't on the board (your hand, discard piles, inside an oracle). */
export function ChoicePanel() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const picked = useGame((s) => s.picked);
  const { dispatch, togglePick, inspect } = useGame.getState();
  const pending = state.pending;
  if (!pending || pending.player !== me || pending.labels) return null;
  // Cards from your hand are picked in the open hand (HandLayer).
  if (isHandPick(state, me)) return null;
  const ids = offBoardOptions(state, me);
  if (ids.length === 0) return null;
  const multi = isMultiPick(state);
  const pick = (id: string) => (multi ? togglePick(id) : dispatch({ type: 'choose', player: me, cards: [id] }));
  return (
    <View style={styles.panel}>
      <Text style={styles.title}>{pending.prompt}</Text>
      {multi && <Text style={styles.meta}>Pick {pending.min === pending.max ? pending.max : `${pending.min ?? 1}–${pending.max}`}, then Done</Text>}
      <ScrollView style={styles.searchList}>
        {ids.map((id) => {
          const def = state.defs[state.cards[id].defId];
          const on = picked.includes(id);
          return (
            <Pressable key={id} onPress={() => pick(id)} onLongPress={() => inspect(id)} style={[styles.option, on && styles.optionOn]}>
              <Text style={[styles.buttonText, on && styles.primaryText]}>
                {on ? '✓ ' : ''}
                {def.name}
              </Text>
              <Text style={styles.meta}>{placeOf(state, me, id)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={styles.meta}>Long-press a card to read it</Text>
    </View>
  );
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
/** A log line in your words: "P1 reveals X" is "You reveal X" when you are P1. */
export function logLine(line: string, me: PlayerId): string {
  const you = `P${me}`;
  const them = `P${me === 0 ? 1 : 0}`;
  return line
    // "P0 wins" → "You win" anywhere in the line ("is" and "has" become "are" and "have").
    .replace(new RegExp(`\\b${you} (is|has)\\b`, 'g'), (_m, v: string) => `You ${v === 'is' ? 'are' : 'have'}`)
    .replace(new RegExp(`\\b${you} (\\w+?)s\\b`, 'g'), 'You $1')
    .replace(new RegExp(`\\b${you}\\b`, 'g'), 'You')
    .replace(new RegExp(`\\b${them}\\b`, 'g'), 'Opponent');
}

export function EventLine() {
  // The latest thing that happened (a phase divider isn't news: the bar names the phase).
  const last = useGame((s) => s.game.log.findLast((l) => !phaseOfLine(l)));
  const me = useGame((s) => s.me);
  // While a reveal or the end of the turn plays out, the latest line would give away what's coming.
  const showing = useGame((s) => s.show.length > 0);
  return (
    <Text numberOfLines={1} style={styles.event}>
      {last && !showing ? logLine(last, me) : ' '}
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
  reveal: { alignItems: 'center' },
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
  panel: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.9)', padding: 16, gap: 8, zIndex: 6 },
  search: { width: '100%', maxWidth: 360, flexShrink: 1, gap: 8 },
  searchInput: { ...PIXEL_BORDER, borderColor: COLORS.border, color: COLORS.text, backgroundColor: COLORS.bg, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  searchList: { flexGrow: 0, maxHeight: 320 },
  option: { ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panelHigh, padding: 10, marginBottom: 6 },
  optionOn: { borderColor: COLORS.gold },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 120, backgroundColor: COLORS.panelHigh, ...PIXEL_BORDER, borderColor: COLORS.opponent, padding: 10, zIndex: 20 },
  toastText: { color: COLORS.text, fontSize: 13, textAlign: 'center' },
  event: { color: COLORS.muted, fontSize: 11, textAlign: 'center', height: 18, paddingHorizontal: 12 },
});
