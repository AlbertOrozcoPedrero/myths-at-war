import { eraLabel } from '../components/EraChip';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { MYTHOLOGIES, type CardType } from '../../data/catalog';
import type { CardDef, Mythology } from '../../engine';
import { useFavorites } from '../../store/favoritesStore';
import { FavoriteMark } from '../components/FavoriteMark';
import { Scrim } from '../components/Overlays';
import { PixelButton } from '../components/PixelButton';
import { COLORS, MYTHOLOGY_COLORS, PIXEL_BORDER } from '../theme';
import {
  activeFilterCount,
  commonTraits,
  EFFECT_GROUPS,
  EMPTY_FILTER,
  mythologyLabel,
  toggle,
  type AbilityFilter,
  type CollectionFilter,
  type CostBucket,
  type SortKey,
  type StatBucket,
} from './filter';

export const TYPE_LABELS: Record<CardType, string> = {
  pantheon: 'Pantheons',
  character: 'Characters',
  resource: 'Resources',
  event: 'Events',
  equipment: 'Equipment',
  summon: 'Summons',
  action: 'Design cards',
};
const COSTS: CostBucket[] = [0, 1, 2, 3, 4, 5, 6];
const STATS: StatBucket[] = [0, 1, 2, 3, 4, 5, 6];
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
const bucketLabel = (n: number) => (n === 6 ? '6+' : String(n));

export function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      {color && <View style={[styles.swatch, { backgroundColor: color }]} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/** The star button in a card's spotlight. */
export function favoriteAction(id: string, favorites: string[], toggle: (id: string) => void) {
  return { label: favorites.includes(id) ? '★ Favorite' : '☆ Add to favorites', onPress: () => toggle(id) };
}

interface Props {
  /** Every card this browser can show (the deck builder passes only cards that fit the tab and the deck). */
  cards: CardDef[];
  /** The cards left after the filter, already worked out by the screen (it shows the count too). */
  shown: CardDef[];
  filter: CollectionFilter;
  setFilter: (f: CollectionFilter) => void;
  /** The type chips under the search (none when there's only one type). */
  types: CardType[];
  /** The deck builder hides "Not playable yet" (those cards can't go in a deck). */
  deckMode?: boolean;
  /** More chips in the tools row (the deck builder's "In deck"). */
  extra?: ReactNode;
  emptyText: string;
  /** Draws one card in the grid at this width. */
  renderCard: (def: CardDef, width: number) => ReactNode;
  onPress: (def: CardDef) => void;
  onLongPress: (def: CardDef) => void;
  /** Narrowest a grid card may be (sets how many columns fit). */
  minCardWidth?: number;
}

/**
 * The card grid with search, type chips, the filter sheet and sorting: the collection and the deck builder share
 * it (the user, 2026-12-11: the deck builder's search should look like the collection's), so they always match.
 */
export function CardBrowser({ cards, shown, filter: f, setFilter, types, deckMode, extra, emptyText, renderCard, onPress, onLongPress, minCardWidth = 108 }: Props) {
  const [showFilters, setShowFilters] = useState(false);
  const favorites = useFavorites((s) => s.ids);
  const { width } = useWindowDimensions();
  const patch = (p: Partial<CollectionFilter>) => setFilter({ ...f, ...p });
  const cols = Math.max(3, Math.floor((Math.min(width, 900) - 16) / (minCardWidth + 8)));
  const cardWidth = Math.floor((Math.min(width, 900) - 16 - (cols - 1) * 8) / cols);
  const nFilters = activeFilterCount(f);
  const sortLabel = SORTS.find((s) => s.id === f.sort)!.label;
  const nextSort = () => patch({ sort: SORTS[(SORTS.findIndex((s) => s.id === f.sort) + 1) % SORTS.length].id });
  // Only what the cards here can match: mythologies and traits that appear, stats when there are characters or equipment.
  const myths = useMemo(() => MYTHOLOGIES.filter((m: Mythology) => cards.some((d) => d.mythology === m)), [cards]);
  const traits = useMemo(() => commonTraits(cards, 4), [cards]);
  const hasStats = cards.some((d) => d.kind === 'character' || d.kind === 'equipment');
  const clearSheet = { mythologies: [], costs: [], abilities: [], eras: [], traits: [], strengths: [], maxPowers: [], effects: [], uniqueOnly: false, needsCheck: false, unplayableOnly: false };

  return (
    <View style={styles.root}>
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

      {types.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeBar} contentContainerStyle={styles.typeRow}>
          {types.map((t) => (
            <Chip key={t} label={TYPE_LABELS[t]} on={f.types.includes(t)} onPress={() => patch({ types: toggle(f.types, t) })} />
          ))}
        </ScrollView>
      )}

      <View style={styles.tools}>
        <PixelButton label={nFilters ? `Filters · ${nFilters}` : 'Filters'} small selected={nFilters > 0} onPress={() => setShowFilters(true)} />
        <PixelButton label={`Sort: ${sortLabel}`} small onPress={nextSort} />
        <Chip label="★ Favorites" on={f.favoritesOnly} onPress={() => patch({ favoritesOnly: !f.favoritesOnly })} />
        {extra}
        {(nFilters > 0 || f.query || f.types.length > 0 || f.favoritesOnly) && <PixelButton label="Clear" small onPress={() => setFilter({ ...EMPTY_FILTER, sort: f.sort })} />}
      </View>

      <FlatList
        key={cols}
        data={shown}
        numColumns={cols}
        keyExtractor={(d) => d.id}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: 8 }}
        initialNumToRender={18}
        ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
        extraData={favorites}
        renderItem={({ item }) => (
          <Pressable onPress={() => onPress(item)} onLongPress={() => onLongPress(item)} delayLongPress={350} accessibilityLabel={item.name}>
            {renderCard(item, cardWidth)}
            {favorites.includes(item.id) && <FavoriteMark width={cardWidth} />}
          </Pressable>
        )}
      />

      {showFilters && (
        <Scrim onClose={() => setShowFilters(false)} align="flex-end">
          <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 10 }}>
            <Text style={styles.section}>Mythology</Text>
            <View style={styles.wrap}>
              {myths.map((m) => (
                <Chip key={m} label={mythologyLabel(m)} color={MYTHOLOGY_COLORS[m]} on={f.mythologies.includes(m)} onPress={() => patch({ mythologies: toggle(f.mythologies, m) })} />
              ))}
            </View>
            <Text style={styles.section}>What it does</Text>
            <View style={styles.wrap}>
              {EFFECT_GROUPS.map((g) => (
                <Chip key={g.id} label={g.label} on={f.effects.includes(g.id)} onPress={() => patch({ effects: toggle(f.effects, g.id) })} />
              ))}
            </View>
            <Text style={styles.section}>Ability</Text>
            <View style={styles.wrap}>
              {ABILITIES.map((a) => (
                <Chip key={a.id} label={a.label} on={f.abilities.includes(a.id)} onPress={() => patch({ abilities: toggle(f.abilities, a.id) })} />
              ))}
            </View>
            <Text style={styles.section}>Cost</Text>
            <View style={styles.wrap}>
              {COSTS.map((c) => (
                <Chip key={c} label={bucketLabel(c)} on={f.costs.includes(c)} onPress={() => patch({ costs: toggle(f.costs, c) })} />
              ))}
            </View>
            {hasStats && (
              <>
                <Text style={styles.section}>Strength</Text>
                <View style={styles.wrap}>
                  {STATS.map((c) => (
                    <Chip key={c} label={bucketLabel(c)} on={f.strengths.includes(c)} onPress={() => patch({ strengths: toggle(f.strengths, c) })} />
                  ))}
                </View>
                <Text style={styles.section}>Max power</Text>
                <View style={styles.wrap}>
                  {STATS.map((c) => (
                    <Chip key={c} label={bucketLabel(c)} on={f.maxPowers.includes(c)} onPress={() => patch({ maxPowers: toggle(f.maxPowers, c) })} />
                  ))}
                </View>
              </>
            )}
            {traits.length > 0 && (
              <>
                <Text style={styles.section}>Trait</Text>
                <View style={styles.wrap}>
                  {traits.map((t) => (
                    <Chip key={t} label={t.toLowerCase()} on={f.traits.includes(t)} onPress={() => patch({ traits: toggle(f.traits, t) })} />
                  ))}
                </View>
              </>
            )}
            <Text style={styles.section}>Era</Text>
            <View style={styles.wrap}>
              {[1, 2].map((e) => (
                <Chip key={e} label={`ERA ${eraLabel(e)}`} on={f.eras.includes(e)} onPress={() => patch({ eras: toggle(f.eras, e) })} />
              ))}
            </View>
            <Text style={styles.section}>Other</Text>
            <View style={styles.wrap}>
              <Chip label="Unique only" on={f.uniqueOnly} onPress={() => patch({ uniqueOnly: !f.uniqueOnly })} />
              <Chip label="Needs checking" on={f.needsCheck} onPress={() => patch({ needsCheck: !f.needsCheck })} />
              {!deckMode && <Chip label="Not playable yet" on={f.unplayableOnly} onPress={() => patch({ unplayableOnly: !f.unplayableOnly })} />}
            </View>
          </ScrollView>
          <View style={styles.tools}>
            <PixelButton label="Clear filters" small onPress={() => patch(clearSheet)} />
            <PixelButton label={`Show ${shown.length} cards`} primary onPress={() => setShowFilters(false)} style={{ flex: 1 }} />
          </View>
        </Scrim>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingTop: 8, alignItems: 'center' },
  search: { flex: 1, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel, color: COLORS.text, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  typeBar: { flexGrow: 0, flexShrink: 0, height: 38, marginTop: 8 },
  typeRow: { gap: 6, paddingHorizontal: 8, alignItems: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8, alignItems: 'center' },
  grid: { padding: 8, paddingTop: 12, gap: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: COLORS.panel },
  chipOn: { borderColor: COLORS.gold, backgroundColor: COLORS.panelHigh },
  chipText: { color: COLORS.muted, fontSize: 12, textTransform: 'capitalize' },
  chipTextOn: { color: COLORS.gold, fontWeight: 'bold' },
  swatch: { width: 10, height: 10 },
  section: { color: COLORS.gold, fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  empty: { color: COLORS.muted, textAlign: 'center', marginTop: 40 },
});
