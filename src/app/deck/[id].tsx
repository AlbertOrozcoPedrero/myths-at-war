import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG } from '../../config';
import { ALL_CARDS, CATALOG, cardType, type CardType } from '../../data/catalog';
import { addProblem, changeCount, copyLimit, countOf, deckProblems, fitsPantheon, partOf, partSize, setPantheon, type DeckPart } from '../../data/deckEdit';
import type { CardDef } from '../../engine';
import { useDecks } from '../../store/deckStore';
import { CardBrowser, Chip, favoriteAction } from '../../ui/collection/CardBrowser';
import { EMPTY_FILTER, filterCards, type CollectionFilter } from '../../ui/collection/filter';
import { CardFace } from '../../ui/components/CardFace';
import { Scrim } from '../../ui/components/Overlays';
import { useFavorites } from '../../store/favoritesStore';
import { PixelButton } from '../../ui/components/PixelButton';
import { Spotlight } from '../../ui/components/Spotlight';
import { COLORS, PIXEL_BORDER } from '../../ui/theme';

type Tab = 'pantheon' | DeckPart;
/** The card types each tab shows (the deck builder's pre-filter; the rest of the filters are the collection's). */
const TAB_TYPES: Record<Tab, CardType[]> = {
  pantheon: ['pantheon'],
  gods: ['character', 'resource', 'event'],
  design: ['equipment', 'summon', 'action'],
};
const FLASH_MS = 2200;
/** A copy gem's size on a grid card of this width. */
const pipSize = (cardWidth: number) => Math.max(6, Math.round(cardWidth * CONFIG.ui.deckPipShare));
/** The copy gems sit just above the card's name strip (the user, 2026-12-11: so the name shows). */
const pipsBottom = (cardWidth: number) => Math.round(Math.max(8, Math.min(13, cardWidth * 0.09)) * 1.3 + 9);

/**
 * Edits one saved deck. Every change is saved on the phone right away. The card list is the collection's browser
 * (same search, filters and sort), pre-filtered to the tab's card types and to cards that fit the deck.
 * Tap a card to add one copy (a pantheon: use it); tap its count badge to take one out; long-press to read it.
 */
export default function DeckEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = useDecks((s) => s.decks.find((d) => d.id === id));
  const save = useDecks((s) => s.save);
  const [tab, setTab] = useState<Tab>(deck && countOf(deck.gods) + countOf(deck.design) > 0 ? 'gods' : 'pantheon');
  // Start on the deck's own mythology; clear it to see every card.
  const [f, setF] = useState<CollectionFilter>(() => ({ ...EMPTY_FILTER, mythologies: deck ? [CATALOG[deck.pantheon].mythology] : [] }));
  const [inDeckOnly, setInDeckOnly] = useState(false);
  const [open, setOpen] = useState<CardDef | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  // A short message after a tap: what was added, or why it couldn't be.
  const [flash, setFlash] = useState<{ text: string; bad: boolean } | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
  }, []);
  const say = (text: string, bad = false) => {
    setFlash({ text, bad });
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), FLASH_MS);
  };

  const favorites = useFavorites((s) => s.ids);
  const toggleFavorite = useFavorites((s) => s.toggle);
  const pantheon = deck ? CATALOG[deck.pantheon] : undefined;
  // What the tab can show at all: its types, playable, fitting the deck's pantheon.
  const pool = useMemo(() => ALL_CARDS.filter((d) => TAB_TYPES[tab].includes(cardType(d)) && !d.unplayable && (tab === 'pantheon' || fitsPantheon(d, pantheon))), [tab, pantheon]);
  const shown = useMemo(() => {
    if (!deck) return [];
    return filterCards(pool, f, favorites).filter((d) => !inDeckOnly || tab === 'pantheon' || (deck[tab][d.id] ?? 0) > 0);
  }, [deck, pool, f, inDeckOnly, tab, favorites]);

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
  const count = (def: CardDef) => {
    const part = partOf(def);
    return part ? (deck[part][def.id] ?? 0) : 0;
  };
  const change = (def: CardDef, delta: 1 | -1) => save(changeCount(deck, def, delta, CATALOG));
  const tabLabel = (t: Tab) => (t === 'pantheon' ? 'Pantheon' : `${t === 'gods' ? 'Gods' : 'Design'} ${countOf(deck[t])}/${partSize(t)}`);
  const choosePantheon = (def: CardDef) => {
    save(setPantheon(deck, def.id, CATALOG));
    setF({ ...f, types: [], mythologies: [def.mythology] });
    setTab('gods');
  };
  const add = (def: CardDef) => {
    if (def.kind === 'pantheon') {
      if (def.id !== deck.pantheon) choosePantheon(def);
      return;
    }
    const problem = addProblem(deck, def, CATALOG);
    if (problem) return say(problem, true);
    change(def, 1);
    say(`${def.name} ${count(def) + 1}/${copyLimit(def)}`);
  };
  const remove = (def: CardDef) => {
    if (count(def) === 0) return;
    change(def, -1);
    say(`${def.name} ${count(def) - 1}/${copyLimit(def)}`);
  };
  const switchTab = (t: Tab) => {
    setTab(t);
    setF({ ...f, types: [] }); // each tab has its own type chips
  };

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
          <PixelButton key={t} label={tabLabel(t)} small selected={tab === t} onPress={() => switchTab(t)} style={{ flex: 1 }} />
        ))}
      </View>

      <CardBrowser
        cards={pool}
        shown={shown}
        filter={f}
        setFilter={setF}
        types={TAB_TYPES[tab]}
        deckMode
        extra={tab !== 'pantheon' ? <Chip label="In deck" on={inDeckOnly} onPress={() => setInDeckOnly(!inDeckOnly)} /> : null}
        emptyText={inDeckOnly ? 'No cards of this kind in the deck yet.' : 'No cards match. Try removing a filter.'}
        minCardWidth={102}
        onPress={add}
        onLongPress={setOpen}
        renderCard={(item, width) => {
          const n = tab === 'pantheon' ? (item.id === deck.pantheon ? 1 : 0) : count(item);
          return (
            <View>
              <View style={styles.cardBox}>
                <CardFace named era def={item} width={width - 4} />
              </View>
              {n > 0 &&
                (tab === 'pantheon' ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>✓</Text>
                  </View>
                ) : (
                  // Tap the count to take one copy out.
                  <Pressable onPress={() => remove(item)} style={[styles.pips, { bottom: pipsBottom(width) }]} accessibilityLabel={`${n} of ${copyLimit(item)} in the deck. Remove one`} hitSlop={8}>
                    {Array.from({ length: copyLimit(item) }, (_, i) => (
                      <View key={i} style={[styles.pip, { width: pipSize(width), height: pipSize(width) }, i < n && styles.pipOn]} />
                    ))}
                  </Pressable>
                ))}
            </View>
          );
        }}
      />

      {flash && (
        <View pointerEvents="none" style={[styles.flash, flash.bad && styles.flashBad]}>
          <Text style={[styles.flashText, flash.bad && styles.flashTextBad]}>{flash.text}</Text>
        </View>
      )}

      {open &&
        (open.kind === 'pantheon' ? (
          <Spotlight
            era
            def={open}
            onClose={() => setOpen(null)}
            actions={[
              {
                label: open.id === deck.pantheon ? 'This is your pantheon' : 'Use this pantheon',
                primary: true,
                disabled: open.id === deck.pantheon,
                onPress: () => {
                  choosePantheon(open);
                  setOpen(null);
                },
              },
              favoriteAction(open.id, favorites, toggleFavorite),
            ]}
          />
        ) : (
          <Spotlight era def={open} onClose={() => setOpen(null)} actions={[favoriteAction(open.id, favorites, toggleFavorite)]} note={addProblem(deck, open, CATALOG) && count(open) < copyLimit(open) ? addProblem(deck, open, CATALOG)! : undefined}>
            <View style={styles.counter}>
              <PixelButton label="−" disabled={count(open) === 0} onPress={() => change(open, -1)} style={styles.countButton} />
              <Text style={styles.countText}>
                {count(open)} / {copyLimit(open)}
              </Text>
              <PixelButton label="+" primary disabled={!!addProblem(deck, open, CATALOG)} onPress={() => change(open, 1)} style={styles.countButton} />
            </View>
          </Spotlight>
        ))}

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
  cardBox: { padding: 1, borderWidth: 1, borderColor: 'transparent' },
  // Copies in the deck: gold gems on a dark chip at the bottom right, above the name strip; no frame (the user, 2026-12-11: the gems are enough).
  pips: { position: 'absolute', right: 4, flexDirection: 'row', gap: 5, alignItems: 'center', paddingHorizontal: 5, paddingVertical: 4, backgroundColor: 'rgba(12,10,20,0.85)' },
  pip: { transform: [{ rotate: '45deg' }], borderWidth: 1, borderColor: COLORS.gold },
  pipOn: { backgroundColor: COLORS.gold, borderColor: '#3a2a06' },
  badge: { position: 'absolute', right: 3, bottom: 3, backgroundColor: COLORS.gold, paddingHorizontal: 5, paddingVertical: 2 },
  badgeText: { color: COLORS.bg, fontSize: 11, fontWeight: 'bold' },
  flash: { position: 'absolute', left: 16, right: 16, bottom: 24, ...PIXEL_BORDER, borderColor: COLORS.gold, backgroundColor: COLORS.panelHigh, paddingHorizontal: 12, paddingVertical: 10 },
  flashBad: { borderColor: COLORS.opponent },
  flashText: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold', textAlign: 'center' },
  flashTextBad: { color: COLORS.text },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  countButton: { minWidth: 64 },
  countText: { color: COLORS.text, fontSize: 18, fontWeight: 'bold', minWidth: 60, textAlign: 'center' },
  sheetTitle: { color: COLORS.gold, fontSize: 16, fontWeight: 'bold' },
  problem: { color: COLORS.text, fontSize: 13 },
});
