import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG } from '../../config';
import { ALL_CARDS, CATALOG, cardType } from '../../data/catalog';
import { Image } from 'expo-image';
import { CARD_ART } from '../cardArt';
import { PixelButton } from '../components/PixelButton';
import { COLORS, MYTHOLOGY_COLORS } from '../theme';
import { HomeHeader } from './HomeHeader';
import { HOME_SHOW, newCard, showToText, textToShow, type HomeCard, type HomeShow, type Side } from './homeShow';

const DRAFT_KEY = 'mythsAtWar.homeEditor.draft';
const SIDES: Side[] = ['left', 'right'];
const nameOf = (id: string) => CATALOG[id]?.name ?? id;

/**
 * The main screen editor: the main screen's top exactly as it shows, and under it the tools to make the
 * show. Pick the gods of each side, set how long each stays and each side's delay, then move (drag),
 * zoom (pinch or − / +) and flip each god. "Copy config" puts the show on the clipboard as text, to paste
 * in the chat so it goes into the code (homeShow.ts). The work in progress is kept on the device.
 */
export function HomeEditor() {
  const window = useWindowDimensions();
  const width = Math.min(window.width, CONFIG.ui.homeMaxWidth);
  const stageH = Math.round(window.height * CONFIG.ui.homeStageShare);

  const [show, setShow] = useState<HomeShow>(HOME_SHOW);
  const [loaded, setLoaded] = useState(false);
  const [side, setSide] = useState<Side>('left');
  const [sel, setSel] = useState<Record<Side, number>>({ left: 0, right: 0 });
  const [playing, setPlaying] = useState(false);
  const [restart, setRestart] = useState(0);
  const [picking, setPicking] = useState(false);
  const [configText, setConfigText] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // The work in progress survives closing the editor or the app.
  useEffect(() => {
    AsyncStorage.getItem(DRAFT_KEY)
      .then((text) => {
        const draft = text ? textToShow(text) : null;
        if (draft && typeof draft !== 'string') setShow(draft);
      })
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(DRAFT_KEY, showToText(show)).catch(() => {});
  }, [show, loaded]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(timer);
  }, [note]);

  const list = show[side];
  const at = Math.min(sel[side], Math.max(0, list.length - 1));
  const current: HomeCard | undefined = list[at];

  const updateCard = (s: Side, i: number, change: (c: HomeCard) => HomeCard) =>
    setShow((sh) => ({ ...sh, [s]: sh[s].map((c, j) => (j === i ? change(c) : c)) }));
  const setList = (s: Side, next: HomeCard[], select: number) => {
    setShow((sh) => ({ ...sh, [s]: next }));
    setSel((v) => ({ ...v, [s]: Math.max(0, Math.min(select, next.length - 1)) }));
  };
  const edit = () => setPlaying(false);
  const zoomBy = (c: HomeCard, zoom: number): HomeCard => {
    // Around the god's middle, so it doesn't run off while zooming.
    const z = Math.max(0.3, Math.min(4, zoom));
    return { ...c, zoom: z, x: c.x + (CONFIG.ui.homeArtAspect * (c.zoom - z)) / 2, y: c.y + (c.zoom - z) / 2 };
  };

  // Dragging on the stage moves the god under the finger's side; two fingers zoom it.
  const live = useRef({ show, sel, playing, width, stageH });
  useEffect(() => {
    live.current = { show, sel, playing, width, stageH };
  });
  const drag = useRef<{ side: Side; i: number; start: HomeCard; x: number; y: number; dist: number } | null>(null);
  // The handlers only read the refs while a finger moves, never while drawing.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const begin = (e: GestureResponderEvent, s: Side) => {
      const { show: sh, sel: sl } = live.current;
      const i = Math.min(sl[s], sh[s].length - 1);
      const t = e.nativeEvent.touches;
      drag.current =
        i < 0
          ? null
          : {
              side: s,
              i,
              start: sh[s][i],
              x: t[0]?.pageX ?? e.nativeEvent.pageX,
              y: t[0]?.pageY ?? e.nativeEvent.pageY,
              dist: t.length >= 2 ? Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) : 0,
            };
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !live.current.playing,
      onMoveShouldSetPanResponder: () => !live.current.playing,
      onPanResponderGrant: (e) => {
        const s: Side = e.nativeEvent.locationX < live.current.width / 2 ? 'left' : 'right';
        setSide(s);
        begin(e, s);
      },
      onPanResponderMove: (e) => {
        const d = drag.current;
        if (!d) return;
        const t = e.nativeEvent.touches;
        // A finger added or lifted: carry on from here.
        if ((t.length >= 2) !== d.dist > 0) {
          begin(e, d.side);
          return;
        }
        if (t.length >= 2) {
          const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
          updateCard(d.side, d.i, () => zoomBy(d.start, d.start.zoom * (dist / d.dist)));
          return;
        }
        const px = (t[0]?.pageX ?? e.nativeEvent.pageX) - d.x;
        const py = (t[0]?.pageY ?? e.nativeEvent.pageY) - d.y;
        // x runs from the outer edge: rightward is more x on the left side, less on the right side.
        updateCard(d.side, d.i, (c) => ({ ...c, x: d.start.x + (d.side === 'left' ? px : -px) / live.current.stageH, y: d.start.y + py / live.current.stageH }));
      },
      onPanResponderRelease: () => (drag.current = null),
      onPanResponderTerminate: () => (drag.current = null),
    });
  });

  const copy = async () => {
    const text = showToText(show);
    try {
      await Clipboard.setStringAsync(text);
      setNote('Config copied: paste it in the chat');
    } catch {
      setConfigText(text);
    }
  };
  const paste = async () => {
    let text = '';
    try {
      text = await Clipboard.getStringAsync();
    } catch {
      // No clipboard access (some browsers): paste by hand below.
    }
    const read = text ? textToShow(text) : null;
    if (read && typeof read !== 'string') return load(read);
    setConfigText('');
  };
  const load = (next: HomeShow) => {
    setShow(next);
    setSel({ left: 0, right: 0 });
    setConfigText(null);
    setRestart((r) => r + 1);
    setNote('Config loaded');
  };
  const original = (c: HomeCard): HomeCard => HOME_SHOW[side].find((o) => o.id === c.id) ?? newCard(c.id);

  const time = (label: string, ms: number, step: number, set: (ms: number) => void) => (
    <View style={styles.timeRow}>
      <Text style={styles.label}>{label}</Text>
      <PixelButton small label="−" onPress={() => set(Math.max(0, ms - step))} />
      <Text style={styles.value}>{(ms / 1000).toFixed(2)} s</Text>
      <PixelButton small label="+" onPress={() => set(ms + step)} />
    </View>
  );
  const u = CONFIG.ui;

  return (
    <View style={styles.root}>
      <View style={[styles.column, { width }]}>
        <HomeHeader
          width={width}
          height={stageH}
          show={show}
          hold={playing ? undefined : sel}
          restart={restart}
          overlay={<View style={[StyleSheet.absoluteFill, { height: stageH, zIndex: 1 }]} {...pan.panHandlers} />}
        />
        {note && (
          <View style={styles.note} pointerEvents="none">
            <Text style={styles.noteText}>{note}</Text>
          </View>
        )}
        <SafeAreaView edges={['bottom']} style={styles.panelArea}>
          <ScrollView contentContainerStyle={styles.panel}>
            <View style={styles.row}>
              <PixelButton
                small
                primary={!playing}
                label={playing ? 'Edit' : '▶ Play'}
                onPress={() => {
                  setPlaying((p) => !p);
                  setRestart((r) => r + 1);
                }}
              />
              <PixelButton small label="Copy config" onPress={copy} />
              <PixelButton small label="Paste config" onPress={paste} />
              <PixelButton small label="✕" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.end} />
            </View>

            <View style={styles.row}>
              {SIDES.map((s) => (
                <PixelButton key={s} small selected={side === s} label={`${s === 'left' ? 'Left' : 'Right'} · ${show[s].length}`} onPress={() => setSide(s)} style={styles.grow} />
              ))}
            </View>

            {current ? (
              <View style={styles.box}>
                <Text style={styles.cardTitle}>
                  {at + 1}. {nameOf(current.id)}
                </Text>
                <View style={styles.row}>
                  <PixelButton small label="Zoom −" onPress={() => (edit(), updateCard(side, at, (c) => zoomBy(c, c.zoom - u.homeEditZoomStep)))} />
                  <Text style={styles.value}>{current.zoom.toFixed(2)}x</Text>
                  <PixelButton small label="Zoom +" onPress={() => (edit(), updateCard(side, at, (c) => zoomBy(c, c.zoom + u.homeEditZoomStep)))} />
                  <PixelButton small selected={current.flip} label="Flip" onPress={() => (edit(), updateCard(side, at, (c) => ({ ...c, flip: !c.flip })))} />
                  <PixelButton small label="Reset" onPress={() => (edit(), updateCard(side, at, original))} />
                </View>
                <Text style={styles.hint}>{playing ? 'Tap Edit (or a god below) to move gods.' : 'Drag a god on its half of the picture to move it; pinch to zoom.'}</Text>
              </View>
            ) : (
              <Text style={styles.hint}>No gods on this side yet: add one.</Text>
            )}

            {list.map((c, i) => (
              <Pressable
                key={`${c.id}-${i}`}
                onPress={() => {
                  setSel((v) => ({ ...v, [side]: i }));
                  edit();
                }}
                style={[styles.item, i === at && styles.itemOn]}
              >
                <View style={[styles.dot, { backgroundColor: MYTHOLOGY_COLORS[CATALOG[c.id].mythology] }]} />
                <Text style={styles.itemText} numberOfLines={1}>
                  {i + 1}. {nameOf(c.id)}
                  {c.flip ? '  ⇋' : ''}
                </Text>
                <PixelButton small label="✕" onPress={() => setList(side, list.filter((_, j) => j !== i), i <= at ? at - 1 : at)} />
              </Pressable>
            ))}
            <PixelButton small label="+ Add a card" onPress={() => setPicking(true)} />

            <View style={styles.box}>
              {time('Each god stays', show.stayMs, u.homeEditTimeStepMs, (ms) => setShow((s) => ({ ...s, stayMs: Math.max(u.homeEditTimeStepMs, ms) })))}
              {time('Fade in', show.fadeMs, u.homeEditFadeStepMs, (ms) => setShow((s) => ({ ...s, fadeMs: ms })))}
              {time('Left side waits', show.delayMs.left, u.homeEditTimeStepMs, (ms) => setShow((s) => ({ ...s, delayMs: { ...s.delayMs, left: ms } })))}
              {time('Right side waits', show.delayMs.right, u.homeEditTimeStepMs, (ms) => setShow((s) => ({ ...s, delayMs: { ...s.delayMs, right: ms } })))}
              <Text style={styles.hint}>The wait is added before each side&apos;s first change; Play starts both sides over.</Text>
            </View>

            <PixelButton
              small
              label="Start over from the game's show"
              onPress={() => {
                setShow(HOME_SHOW);
                setSel({ left: 0, right: 0 });
                setRestart((r) => r + 1);
              }}
            />
          </ScrollView>
        </SafeAreaView>
      </View>

      <CardPicker
        open={picking}
        taken={new Set(list.map((c) => c.id))}
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setPicking(false);
          setList(side, [...list, newCard(id)], list.length);
          edit();
        }}
      />

      <Modal visible={configText !== null} transparent animationType="fade" onRequestClose={() => setConfigText(null)}>
        <View style={styles.modalBack}>
          <View style={styles.modal}>
            <Text style={styles.cardTitle}>Config</Text>
            <Text style={styles.hint}>{configText ? 'Select all and copy it.' : 'Paste a copied config here, then Load it.'}</Text>
            <TextInput value={configText ?? ''} onChangeText={setConfigText} multiline style={styles.configBox} autoCorrect={false} autoCapitalize="none" />
            <View style={styles.row}>
              <PixelButton
                small
                primary
                label="Load it"
                onPress={() => {
                  const read = textToShow(configText ?? '');
                  if (typeof read === 'string') setNote(read);
                  else load(read);
                }}
              />
              <PixelButton small label="Close" onPress={() => setConfigText(null)} style={styles.end} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Every card with art, as a grid of pictures, searchable by name; cards already on this side are marked. */
function CardPicker({ open, taken, onClose, onPick }: { open: boolean; taken: Set<string>; onClose: () => void; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [boxW, setBoxW] = useState(0);
  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_CARDS.filter((d) => CARD_ART[d.id] && (!q || d.name.toLowerCase().includes(q)));
  }, [query]);
  const cols = 3;
  const gap = 6;
  const tileW = boxW > 0 ? (boxW - gap * (cols - 1)) / cols : 0;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBack}>
        <View style={[styles.modal, styles.picker]}>
          <View style={styles.row}>
            <TextInput value={query} onChangeText={setQuery} placeholder="Search a card" placeholderTextColor={COLORS.muted} style={[styles.search, styles.grow]} autoCorrect={false} />
            <PixelButton small label="Close" onPress={onClose} />
          </View>
          <View style={styles.grow} onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}>
            {tileW > 0 && (
              <FlatList
                key={cols}
                data={cards}
                numColumns={cols}
                keyExtractor={(d) => d.id}
                keyboardShouldPersistTaps="handled"
                columnWrapperStyle={{ gap }}
                contentContainerStyle={{ gap }}
                renderItem={({ item }) => (
                  <Pressable onPress={() => onPick(item.id)} style={[styles.tile, { width: tileW, borderColor: MYTHOLOGY_COLORS[item.mythology] }]}>
                    <Image source={CARD_ART[item.id] as number} style={{ width: tileW - 4, height: (tileW - 4) / CONFIG.ui.homeArtAspect }} contentFit="cover" />
                    <Text style={styles.tileName} numberOfLines={1}>
                      {taken.has(item.id) ? '✓ ' : ''}
                      {item.name}
                    </Text>
                    <Text style={styles.tileType}>{cardType(item)}</Text>
                  </Pressable>
                )}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, alignItems: 'center' },
  column: { flex: 1 },
  panelArea: { flex: 1 },
  panel: { padding: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  grow: { flex: 1 },
  end: { marginLeft: 'auto' },
  box: { backgroundColor: COLORS.panel, borderColor: COLORS.border, borderWidth: 2, padding: 8, gap: 6 },
  cardTitle: { color: COLORS.gold, fontWeight: 'bold', fontSize: 15 },
  hint: { color: COLORS.muted, fontSize: 12 },
  value: { color: COLORS.text, minWidth: 54, textAlign: 'center', fontVariant: ['tabular-nums'] },
  label: { color: COLORS.text, flex: 1 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 6, borderWidth: 2, borderColor: 'transparent' },
  itemOn: { borderColor: COLORS.gold, backgroundColor: COLORS.panelHigh },
  itemText: { color: COLORS.text, flex: 1 },
  dot: { width: 10, height: 10 },
  tile: { borderWidth: 2, backgroundColor: COLORS.panelHigh, alignItems: 'center', paddingBottom: 3 },
  tileName: { color: COLORS.text, fontSize: 11, fontWeight: 'bold', marginTop: 2, paddingHorizontal: 2 },
  tileType: { color: COLORS.muted, fontSize: 10 },
  note: { position: 'absolute', top: 12, alignSelf: 'center', backgroundColor: 'rgba(20,17,28,0.94)', borderColor: COLORS.gold, borderWidth: 2, paddingHorizontal: 12, paddingVertical: 6, zIndex: 5 },
  noteText: { color: COLORS.gold },
  modalBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 16 },
  modal: { backgroundColor: COLORS.panel, borderColor: COLORS.gold, borderWidth: 2, padding: 12, gap: 8, maxWidth: 480, width: '100%', alignSelf: 'center' },
  picker: { height: '80%' },
  search: { color: COLORS.text, borderColor: COLORS.border, borderWidth: 2, paddingHorizontal: 8, paddingVertical: 6 },
  configBox: { color: COLORS.text, borderColor: COLORS.border, borderWidth: 2, padding: 8, height: 260, fontFamily: 'monospace', fontSize: 11, textAlignVertical: 'top' },
});
