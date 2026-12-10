import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ALL_CARDS, MYTHOLOGIES, type CardType } from '../data/catalog';
import type { CardDef } from '../engine';
import {
  activeFilterCount,
  EMPTY_FILTER,
  filterCards,
  toggle,
  type AbilityFilter,
  type CollectionFilter,
  type CostBucket,
  type SortKey,
  mythologyLabel,
} from '../ui/collection/filter';
import { CardFace } from '../ui/components/CardFace';
import { Scrim } from '../ui/components/Overlays';
import { PixelButton } from '../ui/components/PixelButton';
import { Spotlight } from '../ui/components/Spotlight';
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from '../ui/theme';

const TYPES: { id: CardType; label: string }[] = [
  { id: 'pantheon', label: 'Pantheons' },
  { id: 'character', label: 'Characters' },
  { id: 'resource', label: 'Resources' },
  { id: 'event', label: 'Events' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'summon', label: 'Summons' },
  { id: 'action', label: 'Design cards' },
];
const NOT_PLAYABLE_NOTE = 'Not playable yet: its abilities are not in the game, so it can\'t go in a deck.';
const COSTS: CostBucket[] = [0, 1, 2, 3, 4, 5, 6];
const ABILITIES: { id: AbilityFilter; label: string }[] = [
  { id: 'influence', label: 'Influence' },
  { id: 'confrontation', label: 'Confrontation' },
  { id: 'reveal', label: 'When revealed' },
  { id: 'static', label: 'Always on' },
  { id: 'none', label: 'No ability' },
];
const SORTS: { id: SortKey; label: string }[] = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'name', label: 'Name' },
  { id: 'cost', label: 'Cost' },
  { id: 'attack', label: 'Strength' },
  { id: 'maxPower', label: 'Max power' },
];

function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      {color && <View style={[styles.swatch, { backgroundColor: color }]} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/** Every card, with search, filters and sorting. */
export default function Collection() {
  const [f, setF] = useState<CollectionFilter>(EMPTY_FILTER);
  const [showFilters, setShowFilters] = useState(false);
  const [open, setOpen] = useState<CardDef | null>(null);
  const { width } = useWindowDimensions();

  const cards = useMemo(() => filterCards(ALL_CARDS, f), [f]);
  const patch = (p: Partial<CollectionFilter>) => setF((prev) => ({ ...prev, ...p }));
  const cols = Math.max(3, Math.floor((Math.min(width, 900) - 16) / 116));
  const cardWidth = Math.floor((Math.min(width, 900) - 16 - (cols - 1) * 8) / cols);
  const nFilters = activeFilterCount(f);
  const sortLabel = SORTS.find((s) => s.id === f.sort)!.label;
  const nextSort = () => patch({ sort: SORTS[(SORTS.findIndex((s) => s.id === f.sort) + 1) % SORTS.length].id });

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Collection</Text>
        <Text style={styles.count}>
          {cards.length} / {ALL_CARDS.length}
        </Text>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={f.query}
          onChangeText={(query) => patch({ query })}
          placeholder="Search name, trait or ability"
          placeholderTextColor={COLORS.muted}
          style={styles.search}
          autoCorrect={false}
        />
        {f.query ? <PixelButton label="✕" small onPress={() => patch({ query: '' })} /> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeBar} contentContainerStyle={styles.typeRow}>
        {TYPES.map((t) => (
          <Chip key={t.id} label={t.label} on={f.types.includes(t.id)} onPress={() => patch({ types: toggle(f.types, t.id) })} />
        ))}
      </ScrollView>

      <View style={styles.tools}>
        <PixelButton label={nFilters ? `Filters · ${nFilters}` : 'Filters'} small selected={nFilters > 0} onPress={() => setShowFilters(true)} />
        <PixelButton label={`Sort: ${sortLabel}`} small onPress={nextSort} />
        {(nFilters > 0 || f.query || f.types.length > 0) && <PixelButton label="Clear" small onPress={() => setF({ ...EMPTY_FILTER, sort: f.sort })} />}
      </View>

      <FlatList
        key={cols}
        data={cards}
        numColumns={cols}
        keyExtractor={(d) => d.id}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: 8 }}
        initialNumToRender={18}
        ListEmptyComponent={<Text style={styles.empty}>No cards match. Try removing a filter.</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => setOpen(item)}>
            <CardFace named def={item} width={cardWidth} />
          </Pressable>
        )}
      />

      {showFilters && (
        <Scrim onClose={() => setShowFilters(false)} align="flex-end">
          <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: 10 }}>
            <Text style={styles.section}>Mythology</Text>
            <View style={styles.wrap}>
              {MYTHOLOGIES.map((m) => (
                <Chip key={m} label={mythologyLabel(m)} color={MYTHOLOGY_COLORS[m]} on={f.mythologies.includes(m)} onPress={() => patch({ mythologies: toggle(f.mythologies, m) })} />
              ))}
            </View>
            <Text style={styles.section}>Cost</Text>
            <View style={styles.wrap}>
              {COSTS.map((c) => (
                <Chip key={c} label={c === 6 ? '6+' : String(c)} on={f.costs.includes(c)} onPress={() => patch({ costs: toggle(f.costs, c) })} />
              ))}
            </View>
            <Text style={styles.section}>Ability</Text>
            <View style={styles.wrap}>
              {ABILITIES.map((a) => (
                <Chip key={a.id} label={a.label} on={f.abilities.includes(a.id)} onPress={() => patch({ abilities: toggle(f.abilities, a.id) })} />
              ))}
            </View>
            <Text style={styles.section}>Era</Text>
            <View style={styles.wrap}>
              {[1, 2].map((e) => (
                <Chip key={e} label={`ERA ${e === 1 ? 'I' : 'II'}`} on={f.eras.includes(e)} onPress={() => patch({ eras: toggle(f.eras, e) })} />
              ))}
            </View>
            <Text style={styles.section}>Other</Text>
            <View style={styles.wrap}>
              <Chip label="Unique only" on={f.uniqueOnly} onPress={() => patch({ uniqueOnly: !f.uniqueOnly })} />
              <Chip label="Needs checking" on={f.needsCheck} onPress={() => patch({ needsCheck: !f.needsCheck })} />
              <Chip label="Not playable yet" on={f.unplayableOnly} onPress={() => patch({ unplayableOnly: !f.unplayableOnly })} />
            </View>
          </ScrollView>
          <View style={styles.tools}>
            <PixelButton
              label="Clear filters"
              small
              onPress={() => patch({ mythologies: [], costs: [], abilities: [], eras: [], uniqueOnly: false, needsCheck: false, unplayableOnly: false })}
            />
            <PixelButton label={`Show ${cards.length} cards`} primary onPress={() => setShowFilters(false)} style={{ flex: 1 }} />
          </View>
        </Scrim>
      )}

      {open && <Spotlight def={open} onClose={() => setOpen(null)} note={open.unplayable ? NOT_PLAYABLE_NOTE : undefined} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', flex: 1 },
  count: { color: COLORS.muted, fontSize: 13 },
  searchRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 8, alignItems: 'center' },
  search: { flex: 1, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel, color: COLORS.text, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  typeBar: { flexGrow: 0, flexShrink: 0, height: 38, marginTop: 8 },

  typeRow: { gap: 6, paddingHorizontal: 8, alignItems: 'center' },
  tools: { flexDirection: 'row', gap: 8, padding: 8, alignItems: 'center' },
  grid: { padding: 8, gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: COLORS.panel },
  chipOn: { borderColor: COLORS.gold, backgroundColor: COLORS.panelHigh },
  chipText: { color: COLORS.muted, fontSize: 12, textTransform: 'capitalize' },
  chipTextOn: { color: COLORS.gold, fontWeight: 'bold' },
  swatch: { width: 10, height: 10 },
  section: { color: COLORS.gold, fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  empty: { color: COLORS.muted, textAlign: 'center', marginTop: 40 },
});
