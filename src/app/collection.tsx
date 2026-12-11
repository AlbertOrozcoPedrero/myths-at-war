import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ALL_CARDS, type CardType } from '../data/catalog';
import type { CardDef } from '../engine';
import { CardBrowser, favoriteAction } from '../ui/collection/CardBrowser';
import { EMPTY_FILTER, filterCards, type CollectionFilter } from '../ui/collection/filter';
import { CardFace } from '../ui/components/CardFace';
import { useFavorites } from '../store/favoritesStore';
import { PixelButton } from '../ui/components/PixelButton';
import { Spotlight } from '../ui/components/Spotlight';
import { COLORS } from '../ui/theme';

const TYPES: CardType[] = ['pantheon', 'character', 'resource', 'event', 'equipment', 'summon', 'action'];
const NOT_PLAYABLE_NOTE = 'Not playable yet: its abilities are not in the game, so it can\'t go in a deck.';

/** Every card, with search, filters and sorting (the same browser as the deck builder's). Tap or long-press to read a card. */
export default function Collection() {
  const [f, setF] = useState<CollectionFilter>(EMPTY_FILTER);
  const [open, setOpen] = useState<CardDef | null>(null);
  const favorites = useFavorites((s) => s.ids);
  const toggleFavorite = useFavorites((s) => s.toggle);
  const cards = useMemo(() => filterCards(ALL_CARDS, f, favorites), [f, favorites]);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Collection</Text>
        <Text style={styles.count}>
          {cards.length} / {ALL_CARDS.length}
        </Text>
      </View>
      <CardBrowser
        cards={ALL_CARDS}
        shown={cards}
        filter={f}
        setFilter={setF}
        types={TYPES}
        emptyText="No cards match. Try removing a filter."
        renderCard={(def, width) => <CardFace named era def={def} width={width} />}
        onPress={setOpen}
        onLongPress={setOpen}
      />
      {open && (
        <Spotlight
          era
          def={open}
          onClose={() => setOpen(null)}
          note={open.unplayable ? NOT_PLAYABLE_NOTE : undefined}
          actions={[favoriteAction(open.id, favorites, toggleFavorite)]}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingTop: 12 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', flex: 1 },
  count: { color: COLORS.muted, fontSize: 13 },
});
