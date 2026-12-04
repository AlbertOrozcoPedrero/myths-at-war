import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG } from '../config';
import { CATALOG } from '../data/catalog';
import { DEFAULT_DECKS, type DeckList } from '../data/decks';
import { deckProblems } from '../data/deckEdit';
import { normalizeCode, useOnline } from '../online/session';
import { useDecks } from '../store/deckStore';
import { useGame, type Opponent } from '../store/gameStore';
import { CardFace } from '../ui/components/CardFace';
import { Scrim } from '../ui/components/Overlays';
import { PixelButton } from '../ui/components/PixelButton';
import { COLORS, PIXEL_BORDER } from '../ui/theme';

const OPPONENTS: { id: Opponent | 'online'; label: string; ready: boolean }[] = [
  { id: 'bot', label: 'Bot', ready: true },
  { id: 'online', label: 'Online', ready: true },
];

const count = (cards: Record<string, number>) => Object.values(cards).reduce((a, b) => a + b, 0);

const RANDOM = 'random';

/** A small tile for one deck in a horizontal picker. */
function DeckTile({ deck, selected, onPress }: { deck: DeckList; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.tile, selected && styles.tileOn]} accessibilityLabel={deck.name}>
      <CardFace named def={CATALOG[deck.pantheon]} width={64} />
      <Text style={[styles.tileName, selected && styles.tileNameOn]} numberOfLines={1}>
        {deck.name}
      </Text>
    </Pressable>
  );
}

function RandomTile({ selected, onPress }: { selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.tile, selected && styles.tileOn]} accessibilityLabel="Random">
      <View style={styles.randomFace}>
        <Text style={styles.randomMark}>?</Text>
      </View>
      <Text style={[styles.tileName, selected && styles.tileNameOn]}>Random</Text>
    </Pressable>
  );
}

/** Horizontal deck picker with a summary of the chosen deck underneath. */
function DeckPicker({
  decks,
  value,
  onChange,
  allowRandom,
}: {
  decks: DeckList[];
  value: string;
  onChange: (id: string) => void;
  allowRandom?: boolean;
}) {
  const deck = decks.find((d) => d.id === value);
  const pantheon = deck && CATALOG[deck.pantheon];
  return (
    <View style={{ gap: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
        {allowRandom && <RandomTile selected={value === RANDOM} onPress={() => onChange(RANDOM)} />}
        {decks.map((d) => (
          <DeckTile key={d.id} deck={d} selected={d.id === value} onPress={() => onChange(d.id)} />
        ))}
      </ScrollView>
      <View style={styles.summary}>
        {deck && pantheon ? (
          <>
            <Text style={styles.deckName}>
              {deck.name} <Text style={styles.deckMeta}>· {pantheon.mythology}</Text>
            </Text>
            <Text style={styles.deckMeta}>{deck.blurb ?? 'Your deck'}</Text>
            <Text style={styles.deckMeta}>
              {count(deck.gods)} gods · {count(deck.design)} design · reserve{' '}
              {pantheon.kind === 'pantheon' ? pantheon.startingReserve : '?'}
            </Text>
          </>
        ) : (
          <Text style={styles.deckMeta}>A deck picked at random when the game starts.</Text>
        )}
      </View>
    </View>
  );
}

/** Choose the opponent and both decks, then start. */
export default function PlaySetup() {
  const [opponent, setOpponent] = useState<Opponent>('bot');
  const [myDeck, setMyDeck] = useState(DEFAULT_DECKS[0].id);
  const [botDeck, setBotDeck] = useState(DEFAULT_DECKS[1].id);

  // Your finished decks first, then the prebuilt ones.
  const saved = useDecks((s) => s.decks);
  const decks = [...saved.filter((d) => deckProblems(d, CATALOG).length === 0), ...DEFAULT_DECKS];
  const unfinished = saved.length - (decks.length - DEFAULT_DECKS.length);

  const online = useOnline();
  const [code, setCode] = useState('');
  const chosen = () => decks.find((d) => d.id === myDeck) ?? decks[0];

  // An online game starts when the other phone arrives: then go to the board.
  useEffect(() => {
    if (online.status === 'playing') router.replace('/game');
  }, [online.status]);

  const start = () => {
    const find = (id: string) => decks.find((d) => d.id === id) ?? decks[Math.floor(Math.random() * decks.length)];
    useGame.getState().startGame({ opponent, myDeck: find(myDeck), opponentDeck: find(botDeck) });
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
        <DeckPicker decks={decks} value={myDeck} onChange={setMyDeck} />
        {unfinished > 0 && (
          <Text style={styles.deckMeta}>
            {unfinished} of your decks {unfinished === 1 ? 'isn’t' : 'aren’t'} finished yet: complete {unfinished === 1 ? 'it' : 'them'} in Decks.
          </Text>
        )}

        {opponent === 'bot' ? (
          <>
            <Text style={styles.section}>Bot’s deck</Text>
            <DeckPicker decks={decks} value={botDeck} onChange={setBotDeck} allowRandom />
          </>
        ) : (
          <>
            <Text style={styles.section}>Join a friend’s game</Text>
            <View style={styles.row}>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(normalizeCode(t))}
                placeholder="GAME CODE"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={CONFIG.online.codeLength}
                style={styles.codeInput}
              />
              <PixelButton
                label="Join"
                primary
                disabled={code.length !== CONFIG.online.codeLength || online.status !== 'idle'}
                onPress={() => online.join(code, chosen())}
              />
            </View>
            <Text style={styles.deckMeta}>Or host: you get a code to send to your friend. Your phone runs the game.</Text>
          </>
        )}
      </ScrollView>
      <View style={styles.footer}>
        {opponent === 'bot' ? (
          <PixelButton label="Start game" primary onPress={start} style={{ paddingVertical: 14 }} />
        ) : (
          <PixelButton label="Host a game" primary disabled={online.status !== 'idle'} onPress={() => online.host(chosen())} style={{ paddingVertical: 14 }} />
        )}
      </View>

      {online.status === 'error' && (
        <Scrim onClose={online.leave}>
          <Text style={styles.sheetTitle}>Couldn’t connect</Text>
          <Text style={styles.deckMeta}>{online.error}</Text>
          <PixelButton label="OK" onPress={online.leave} />
        </Scrim>
      )}
      {(online.status === 'waiting' || online.status === 'connecting') && (
        <Scrim onClose={() => {}}>
          {online.role === 'host' ? (
            <>
              <Text style={styles.sheetTitle}>Your game code</Text>
              <Text style={styles.bigCode} selectable>
                {online.code}
              </Text>
              <Text style={styles.deckMeta}>
                Send it to your friend. They pick Online, type the code and tap Join. The game starts when they arrive.
              </Text>
              <PixelButton label="Send code…" onPress={() => Share.share({ message: `Join my Myths at War game: ${online.code}` }).catch(() => {})} />
            </>
          ) : (
            <>
              <Text style={styles.sheetTitle}>Joining {online.code}…</Text>
              <Text style={styles.deckMeta}>{online.status === 'connecting' ? 'Connecting…' : 'Waiting for the host’s game.'}</Text>
            </>
          )}
          <Text style={styles.deckMeta}>{online.connected ? 'Connected to the server.' : 'Connecting to the server…'}</Text>
          <PixelButton label="Cancel" onPress={online.leave} />
        </Scrim>
      )}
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
  tiles: { gap: 8, paddingRight: 8 },
  tile: { alignItems: 'center', gap: 4, padding: 6, width: 82, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel },
  tileOn: { borderColor: COLORS.gold },
  tileName: { color: COLORS.muted, fontSize: 11, fontWeight: 'bold' },
  tileNameOn: { color: COLORS.gold },
  randomFace: { width: 64, aspectRatio: 1 / CONFIG.ui.cardAspect, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg, ...PIXEL_BORDER, borderColor: COLORS.border },
  randomMark: { color: COLORS.gold, fontSize: 28, fontWeight: 'bold' },
  summary: { padding: 10, gap: 2, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel },
  deckName: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' },
  deckMeta: { color: COLORS.muted, fontSize: 12 },
  codeInput: { flex: 1, ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel, color: COLORS.text, paddingHorizontal: 10, paddingVertical: 8, fontSize: 18, letterSpacing: 4, fontWeight: 'bold' },
  sheetTitle: { color: COLORS.gold, fontSize: 16, fontWeight: 'bold' },
  bigCode: { color: COLORS.text, fontSize: 40, fontWeight: 'bold', letterSpacing: 8, textAlign: 'center', paddingVertical: 8 },
  footer: { padding: 16, borderTopWidth: 2, borderTopColor: COLORS.border },
});
