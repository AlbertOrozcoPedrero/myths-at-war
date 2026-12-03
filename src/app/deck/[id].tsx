import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ALL_CARDS, CATALOG } from '../../data/catalog';
import { addProblem, changeCount, copyLimit, countOf, deckProblems, fitsPantheon, partOf, partSize, setPantheon, type DeckPart } from '../../data/deckEdit';
import type { CardDef, Mythology } from '../../engine';
import { useDecks } from '../../store/deckStore';
import { EMPTY_FILTER, filterCards, toggle } from '../../ui/collection/filter';
import { CardDetails } from '../../ui/components/CardDetails';
import { CardFace } from '../../ui/components/CardFace';
import { Scrim } from '../../ui/components/Overlays';
import { PixelButton } from '../../ui/components/PixelButton';
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from '../../ui/theme';

type Tab = 'pantheon' | DeckPart;
const MYTHS: Mythology[] = ['norse', 'japanese', 'greek', 'egyptian', 'aztec', 'cthulhu', 'celtic', 'gray'];

function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      {color && <View style={[styles.swatch, { backgroundColor: color }]} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/** Edits one saved deck. Every change is saved on the phone right away. */
export default function DeckEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = useDecks((s) => s.decks.find((d) => d.id === id));
  const save = useDecks((s) => s.save);
  const [tab, setTab] = useState<Tab>(deck && countOf(deck.gods) + countOf(deck.design) > 0 ? 'gods' : 'pantheon');
  const [query, setQuery] = useState('');
  // Start on the deck's own mythology; clear the chip to see every card.
  const [myths, setMyths] = useState<Mythology[]>(() => (deck ? [CATALOG[deck.pantheon].mythology] : []));
  const [inDeckOnly, setInDeckOnly] = useState(false);
  const [open, setOpen] = useState<CardDef | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  const { width } = useWindowDimensions();

  const pantheon = deck ? CATALOG[deck.pantheon] : undefined;
  const cards = useMemo(() => {
    if (!deck) return [];
    const types = tab === 'pantheon' ? (['pantheon'] as const) : tab === 'gods' ? (['character', 'resource', 'event'] as const) : (['equipment', 'summon', 'action'] as const);
    return filterCards(ALL_CARDS, { ...EMPTY_FILTER, query, mythologies: myths, types: [...types] }).filter(
      (d) => (tab === 'pantheon' || fitsPantheon(d, pantheon)) && (!inDeckOnly || tab === 'pantheon' || (deck[tab][d.id] ?? 0) > 0),
    );
  }, [deck, tab, query, myths, inDeckOnly, pantheon]);

  if (!deck) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <PixelButton label="‹" small onPress={() => router.back()} />
          <Text style={styles.title}>Deck not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const problems = deckProblems(deck, CATALOG);
  const cols = Math.max(3, Math.floor((Math.min(width, 900) - 16) / 110));
  const cardWidth = Math.floor((Math.min(width, 900) - 16 - (cols - 1) * 8) / cols);
  const count = (def: CardDef) => {
    const part = partOf(def);
    return part ? (deck[part][def.id] ?? 0) : 0;
  };
  const change = (def: CardDef, delta: 1 | -1) => save(changeCount(deck, def, delta, CATALOG));
  const tabLabel = (t: Tab) => (t === 'pantheon' ? 'Pantheon' : `${t === 'gods' ? 'Gods' : 'Design'} ${countOf(deck[t])}/${partSize(t)}`);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <TextInput
          value={deck.name}
          onChangeText={(name) => save({ ...deck, name })}
          style={styles.name}
          maxLength={30}
          placeholder="Deck name"
          placeholderTextColor={COLORS.muted}
        />
        <Pressable onPress={() => problems.length && setShowProblems(true)} style={[styles.status, problems.length === 0 && styles.statusOk]}>
          <Text style={[styles.statusText, problems.length === 0 && styles.statusTextOk]}>
            {problems.length === 0 ? 'Ready ✓' : `${problems.length} to fix`}
          </Text>
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {(['pantheon', 'gods', 'design'] as Tab[]).map((t) => (
          <PixelButton key={t} label={tabLabel(t)} small selected={tab === t} onPress={() => setTab(t)} style={{ flex: 1 }} />
        ))}
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, trait or ability"
          placeholderTextColor={COLORS.muted}
          style={styles.search}
          autoCorrect={false}
        />
        {tab !== 'pantheon' && <Chip label="In deck" on={inDeckOnly} onPress={() => setInDeckOnly(!inDeckOnly)} />}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipBar} contentContainerStyle={styles.chipRow}>
        {MYTHS.map((m) => (
          <Chip key={m} label={m} color={MYTHOLOGY_COLORS[m]} on={myths.includes(m)} onPress={() => setMyths(toggle(myths, m))} />
        ))}
      </ScrollView>

      <FlatList
        key={cols}
        data={cards}
        numColumns={cols}
        keyExtractor={(d) => d.id}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: 8 }}
        initialNumToRender={18}
        ListEmptyComponent={<Text style={styles.empty}>{inDeckOnly ? 'No cards of this kind in the deck yet.' : 'No cards match.'}</Text>}
        renderItem={({ item }) => {
          const n = tab === 'pantheon' ? (item.id === deck.pantheon ? 1 : 0) : count(item);
          return (
            <Pressable onPress={() => setOpen(item)} accessibilityLabel={item.name}>
              <View style={[styles.cardBox, n > 0 && styles.cardBoxOn]}>
                <CardFace def={item} width={cardWidth - 4} />
              </View>
              {n > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{tab === 'pantheon' ? '✓' : `${n}/${copyLimit(item)}`}</Text>
                </View>
              )}
            </Pressable>
          );
        }}
      />

      {open && (
        <Scrim onClose={() => setOpen(null)} align="flex-end">
          <ScrollView style={{ maxHeight: 420 }}>
            <CardDetails def={open} />
          </ScrollView>
          {open.kind === 'pantheon' ? (
            <PixelButton
              label={open.id === deck.pantheon ? 'This is your pantheon' : 'Use this pantheon'}
              primary
              disabled={open.id === deck.pantheon}
              onPress={() => {
                save(setPantheon(deck, open.id, CATALOG));
                setMyths([open.mythology]);
                setOpen(null);
                setTab('gods');
              }}
            />
          ) : (
            <View style={{ gap: 6 }}>
              <View style={styles.counter}>
                <PixelButton label="−" disabled={count(open) === 0} onPress={() => change(open, -1)} style={styles.countButton} />
                <Text style={styles.countText}>
                  {count(open)} / {copyLimit(open)}
                </Text>
                <PixelButton label="+" primary disabled={!!addProblem(deck, open, CATALOG)} onPress={() => change(open, 1)} style={styles.countButton} />
              </View>
              {addProblem(deck, open, CATALOG) && count(open) < copyLimit(open) && (
                <Text style={styles.hint}>{addProblem(deck, open, CATALOG)}</Text>
              )}
            </View>
          )}
          <PixelButton label="Close" onPress={() => setOpen(null)} />
        </Scrim>
      )}

      {showProblems && (
        <Scrim onClose={() => setShowProblems(false)}>
          <Text style={styles.sheetTitle}>To play this deck</Text>
          {problems.map((p) => (
            <Text key={p} style={styles.problem}>
              • {p}
            </Text>
          ))}
          <PixelButton label="OK" onPress={() => setShowProblems(false)} />
        </Scrim>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: 'bold' },
  name: { flex: 1, color: COLORS.text, fontSize: 18, fontWeight: 'bold', paddingVertical: 4, borderBottomWidth: 2, borderBottomColor: COLORS.border },
  status: { ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 8, paddingVertical: 5 },
  statusOk: { borderColor: COLORS.gold },
  statusText: { color: COLORS.muted, fontSize: 12, fontWeight: 'bold' },
  statusTextOk: { color: COLORS.gold },
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 8 },
  searchRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingTop: 8, alignItems: 'center' },
  search: { flex: 1, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel, color: COLORS.text, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  chipBar: { flexGrow: 0, flexShrink: 0, height: 38, marginTop: 8 },
  chipRow: { gap: 6, paddingHorizontal: 8, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: COLORS.panel },
  chipOn: { borderColor: COLORS.gold, backgroundColor: COLORS.panelHigh },
  chipText: { color: COLORS.muted, fontSize: 12, textTransform: 'capitalize' },
  chipTextOn: { color: COLORS.gold, fontWeight: 'bold' },
  swatch: { width: 10, height: 10 },
  grid: { padding: 8, gap: 8 },
  cardBox: { padding: 1, borderWidth: 1, borderColor: 'transparent' },
  cardBoxOn: { borderColor: COLORS.gold },
  badge: { position: 'absolute', right: 2, top: 2, backgroundColor: COLORS.gold, paddingHorizontal: 5, paddingVertical: 1 },
  badgeText: { color: COLORS.bg, fontSize: 11, fontWeight: 'bold' },
  empty: { color: COLORS.muted, textAlign: 'center', marginTop: 40 },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  countButton: { minWidth: 64 },
  countText: { color: COLORS.text, fontSize: 18, fontWeight: 'bold', minWidth: 60, textAlign: 'center' },
  hint: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
  sheetTitle: { color: COLORS.gold, fontSize: 16, fontWeight: 'bold' },
  problem: { color: COLORS.text, fontSize: 13 },
});
