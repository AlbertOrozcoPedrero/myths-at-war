import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CATALOG } from '../data/catalog';
import { decodeDeck, encodeDeck } from '../data/deckCode';
import { countOf, deckProblems, emptyDeck } from '../data/deckEdit';
import { DEFAULT_DECKS, type DeckList } from '../data/decks';
import { newDeckId, useDecks } from '../store/deckStore';
import { CardFace } from '../ui/components/CardFace';
import { Scrim } from '../ui/components/Overlays';
import { PixelButton } from '../ui/components/PixelButton';
import { COLORS, PIXEL_BORDER } from '../ui/theme';

const FIRST_PANTHEON = Object.values(CATALOG).find((d) => d.kind === 'pantheon')!.id;

function DeckRow({ deck, children, onPress }: { deck: DeckList; children?: React.ReactNode; onPress?: () => void }) {
  const problems = deckProblems(deck, CATALOG);
  return (
    <View style={styles.row}>
      <Pressable onPress={onPress} style={styles.rowMain} accessibilityLabel={deck.name}>
        <CardFace named def={CATALOG[deck.pantheon]} width={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.deckName} numberOfLines={1}>
            {deck.name || 'Unnamed deck'}
          </Text>
          <Text style={styles.meta}>
            {countOf(deck.gods)} gods · {countOf(deck.design)} design
          </Text>
          <Text style={[styles.meta, problems.length === 0 && styles.ready]}>
            {problems.length === 0 ? 'Ready to play' : `${problems.length} to fix`}
          </Text>
        </View>
      </Pressable>
      {children && <View style={styles.rowButtons}>{children}</View>}
    </View>
  );
}

/** Your saved decks and the prebuilt ones: build, copy, share and import. */
export default function Decks() {
  const { decks, save, remove } = useDecks();
  const [importing, setImporting] = useState(false);
  const [code, setCode] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [sharing, setSharing] = useState<DeckList | null>(null);
  const [deleting, setDeleting] = useState<DeckList | null>(null);

  const open = (deck: DeckList) => router.push({ pathname: '/deck/[id]', params: { id: deck.id } });
  const copy = (deck: DeckList, name = `${deck.name} copy`) => {
    const fresh: DeckList = { id: newDeckId(), name, pantheon: deck.pantheon, gods: { ...deck.gods }, design: { ...deck.design } };
    save(fresh);
    return fresh;
  };
  const create = () => open(copy(emptyDeck('', FIRST_PANTHEON), 'New deck'));
  const doImport = () => {
    const result = decodeDeck(code, newDeckId(), CATALOG);
    if ('error' in result) return setImportError(result.error);
    save(result);
    setImporting(false);
    setCode('');
    setImportError(null);
  };
  const share = async (deck: DeckList) => {
    try {
      await Share.share({ message: encodeDeck(deck) });
    } catch {
      // Sharing isn't available everywhere (some browsers): the code stays on screen to copy.
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Decks</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.actions}>
          <PixelButton label="New deck" primary onPress={create} style={{ flex: 1 }} />
          <PixelButton label="Import code" onPress={() => setImporting(true)} style={{ flex: 1 }} />
        </View>

        <Text style={styles.section}>Your decks</Text>
        {decks.length === 0 && <Text style={styles.meta}>No decks yet. Start a new one, or copy a prebuilt deck below.</Text>}
        {decks.map((d) => (
          <DeckRow key={d.id} deck={d} onPress={() => open(d)}>
            <PixelButton label="Share" small onPress={() => setSharing(d)} />
            <PixelButton label="Copy" small onPress={() => copy(d)} />
            <PixelButton label="Delete" small onPress={() => setDeleting(d)} />
          </DeckRow>
        ))}

        <Text style={styles.section}>Prebuilt</Text>
        {DEFAULT_DECKS.map((d) => (
          <DeckRow key={d.id} deck={d}>
            <PixelButton label="Copy & edit" small onPress={() => open(copy(d, d.name))} />
            <PixelButton label="Share" small onPress={() => setSharing(d)} />
          </DeckRow>
        ))}
      </ScrollView>

      {importing && (
        <Scrim onClose={() => setImporting(false)}>
          <Text style={styles.sheetTitle}>Import a deck</Text>
          <Text style={styles.meta}>Paste a deck code someone shared with you.</Text>
          <TextInput
            value={code}
            onChangeText={(t) => {
              setCode(t);
              setImportError(null);
            }}
            placeholder="MAW1~…"
            placeholderTextColor={COLORS.muted}
            style={styles.codeBox}
            multiline
            autoCorrect={false}
            autoCapitalize="none"
          />
          {importError && <Text style={styles.error}>{importError}</Text>}
          <View style={styles.actions}>
            <PixelButton label="Cancel" onPress={() => setImporting(false)} style={{ flex: 1 }} />
            <PixelButton label="Import" primary disabled={!code.trim()} onPress={doImport} style={{ flex: 1 }} />
          </View>
        </Scrim>
      )}

      {sharing && (
        <Scrim onClose={() => setSharing(null)}>
          <Text style={styles.sheetTitle}>Share “{sharing.name}”</Text>
          <Text style={styles.meta}>Send this code; the other player taps Import code and pastes it.</Text>
          <TextInput value={encodeDeck(sharing)} style={styles.codeBox} multiline editable={false} selectTextOnFocus />
          <View style={styles.actions}>
            <PixelButton label="Close" onPress={() => setSharing(null)} style={{ flex: 1 }} />
            <PixelButton label="Send…" primary onPress={() => share(sharing)} style={{ flex: 1 }} />
          </View>
        </Scrim>
      )}

      {deleting && (
        <Scrim onClose={() => setDeleting(null)}>
          <Text style={styles.sheetTitle}>Delete “{deleting.name}”?</Text>
          <Text style={styles.meta}>This can’t be undone.</Text>
          <View style={styles.actions}>
            <PixelButton label="Keep" onPress={() => setDeleting(null)} style={{ flex: 1 }} />
            <PixelButton
              label="Delete"
              primary
              onPress={() => {
                remove(deleting.id);
                setDeleting(null);
              }}
              style={{ flex: 1 }}
            />
          </View>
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
  actions: { flexDirection: 'row', gap: 8 },
  section: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold', marginTop: 10, letterSpacing: 1 },
  row: { ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel, padding: 8, gap: 8 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowButtons: { flexDirection: 'row', gap: 6, justifyContent: 'flex-end' },
  deckName: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' },
  meta: { color: COLORS.muted, fontSize: 12 },
  ready: { color: COLORS.gold },
  sheetTitle: { color: COLORS.gold, fontSize: 16, fontWeight: 'bold' },
  codeBox: { ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.bg, color: COLORS.text, padding: 8, minHeight: 90, fontSize: 12, fontFamily: 'monospace', textAlignVertical: 'top' },
  error: { color: COLORS.danger, fontSize: 12 },
});
