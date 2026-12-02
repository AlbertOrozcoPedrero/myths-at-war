import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, type DeckList } from '../data/decks';
import { useGame, type Opponent } from '../store/gameStore';
import { CardFace } from '../ui/components/CardFace';
import { PixelButton } from '../ui/components/PixelButton';
import { COLORS, PIXEL_BORDER } from '../ui/theme';

const OPPONENTS: { id: Opponent | 'hotseat' | 'online'; label: string; ready: boolean }[] = [
  { id: 'bot', label: 'Bot', ready: true },
  { id: 'hotseat', label: 'Same phone', ready: false },
  { id: 'online', label: 'Online', ready: false },
];

const count = (cards: Record<string, number>) => Object.values(cards).reduce((a, b) => a + b, 0);

function DeckRow({ deck, selected, onPress }: { deck: DeckList; selected: boolean; onPress: () => void }) {
  const pantheon = CATALOG[deck.pantheon];
  return (
    <Pressable onPress={onPress} style={[styles.deck, selected && styles.deckOn]}>
      <CardFace def={pantheon} width={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.deckName}>{deck.name}</Text>
        <Text style={styles.deckMeta}>
          {pantheon.mythology} · reserve {pantheon.kind === 'pantheon' ? pantheon.startingReserve : '?'}
        </Text>
        <Text style={styles.deckMeta}>
          {count(deck.gods)} gods · {count(deck.design)} design
        </Text>
      </View>
      {selected && <Text style={styles.check}>✓</Text>}
    </Pressable>
  );
}

/** Choose the opponent and both decks, then start. */
export default function PlaySetup() {
  const [opponent, setOpponent] = useState<Opponent>('bot');
  const [myDeck, setMyDeck] = useState(DEFAULT_DECKS[0]);
  const [botDeck, setBotDeck] = useState(DEFAULT_DECKS[1]);

  const start = () => {
    useGame.getState().startGame({ opponent, myDeck, opponentDeck: botDeck });
    router.replace('/game');
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Play</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.section}>Opponent</Text>
        <View style={styles.row}>
          {OPPONENTS.map((o) => (
            <PixelButton
              key={o.id}
              label={o.ready ? o.label : `${o.label} · soon`}
              small
              disabled={!o.ready}
              selected={o.id === opponent}
              onPress={() => o.ready && setOpponent(o.id as Opponent)}
            />
          ))}
        </View>

        <Text style={styles.section}>Your deck</Text>
        {DEFAULT_DECKS.map((d) => (
          <DeckRow key={d.id} deck={d} selected={d.id === myDeck.id} onPress={() => setMyDeck(d)} />
        ))}

        <Text style={styles.section}>Bot's deck</Text>
        {DEFAULT_DECKS.map((d) => (
          <DeckRow key={d.id} deck={d} selected={d.id === botDeck.id} onPress={() => setBotDeck(d)} />
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <PixelButton label="Start game" primary onPress={start} style={{ paddingVertical: 14 }} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: 'bold' },
  body: { padding: 16, gap: 10 },
  section: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold', marginTop: 10, letterSpacing: 1 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  deck: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel },
  deckOn: { borderColor: COLORS.gold },
  deckName: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' },
  deckMeta: { color: COLORS.muted, fontSize: 12 },
  check: { color: COLORS.gold, fontSize: 22, fontWeight: 'bold', paddingHorizontal: 8 },
  footer: { padding: 16, borderTopWidth: 2, borderTopColor: COLORS.border },
});
