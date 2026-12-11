import { useEffect, useRef, useState } from 'react';
import { typeColor } from '../cardStyle';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONFIG } from '../../config';
import type { CardDef } from '../../engine';
import type { LiveNumbers } from '../cardStyle';
import { COLORS } from '../theme';
import { PixelButton } from './PixelButton';
import { SpotlightCard, type AbilityUse } from './SpotlightCard';

export interface SpotlightAction {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}

/** One card of a carousel, with what you can do with that card. */
export interface SpotlightPage {
  def: CardDef;
  live?: LiveNumbers;
  actions?: SpotlightAction[];
  /** Its square between the arrows is marked (a piece of equipment you can still use). */
  mark?: boolean;
  /** Its abilities you use yourself: tap the text to use one (see `AbilityUse`). */
  uses?: (AbilityUse | undefined)[];
}

interface Props {
  def: CardDef;
  live?: LiveNumbers;
  /** One line under the card (tired…). */
  note?: string;
  actions?: SpotlightAction[];
  /** More cards after this one (a character's equipment, the rest of your hand): swipe or use the arrows to see them. */
  more?: SpotlightPage[];
  /** The first card's square is marked (see `SpotlightPage.mark`). */
  mark?: boolean;
  /** The first card's abilities you use yourself (see `SpotlightPage.uses`). */
  uses?: (AbilityUse | undefined)[];
  /** The page to open on (0 = the first card). */
  startPage?: number;
  /** Extra controls under the card (the deck editor's − / +). */
  children?: React.ReactNode;
  /** Show each card's ERA under its top-left badge (collection and deck builder, never in a game). */
  era?: boolean;
  onClose: () => void;
}

const native = Platform.OS !== 'web';

/**
 * A card in the spotlight: it fades in, big, in the middle of the screen. A unit (character + equipment) shows as a carousel. Buttons sit
 * under the card, never on it. Tap outside to close.
 */
export function Spotlight({ def, live, note, actions = [], mark, uses, more = [], startPage = 0, children, era, onClose }: Props) {
  const { width, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Stay clear of the notch and the home bar.
  const height = screenHeight - insets.top - insets.bottom;
  const { spotlightMaxWidth } = CONFIG.ui;
  const pages: SpotlightPage[] = [{ def, live, actions, mark, uses }, ...more];
  const carousel = pages.length > 1;
  // Room under the card: each button row, the carousel's arrows, a note, extra controls.
  const { spotlightGapSpace, spotlightButtonSpace, spotlightPagerSpace, spotlightExtraSpace } = CONFIG.ui;
  const buttons = Math.max(...pages.map((p) => p.actions?.length ?? 0)) + 1;
  const below = spotlightGapSpace + buttons * spotlightButtonSpace + (carousel ? spotlightPagerSpace : 0) + (note ? 20 : 0) + (children ? spotlightExtraSpace : 0);
  const cardWidth = Math.floor(Math.min(width - 48 - CONFIG.ui.spotlightPageGap, spotlightMaxWidth, (height - 32 - below) / CONFIG.ui.cardAspect));
  const [rise] = useState(() => new Animated.Value(0));
  const [page, setPage] = useState(startPage);
  const scroller = useRef<ScrollViewInstance>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The scroll position, live: the gold square slides along the page squares with your finger.
  const [scrollX] = useState(() => new Animated.Value(startPage * pageWOf(cardWidth)));
  // Once the scroll stops (`spotlightSettleMs` without moving), the buttons follow the page it landed on.
  const pageW = pageWOf(cardWidth);
  useEffect(() => {
    const id = scrollX.addListener(({ value }) => {
      if (settle.current) clearTimeout(settle.current);
      settle.current = setTimeout(() => setPage(Math.round(value / pageW)), CONFIG.ui.spotlightSettleMs);
    });
    return () => {
      scrollX.removeListener(id);
      if (settle.current) clearTimeout(settle.current);
    };
  }, [scrollX, pageW]);

  useEffect(() => {
    rise.setValue(0);
    Animated.timing(rise, { toValue: 1, duration: CONFIG.ui.spotlightInMs, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
  }, [def.id, rise]);

  // Each carousel page is the card plus a gap, so neighbouring cards don't touch (`pageW`, above).
  const go = (i: number) => {
    const to = Math.max(0, Math.min(pages.length - 1, i));
    scroller.current?.scrollTo({ x: to * pageW, animated: true });
    setPage(to);
  };

  // A gentle entrance: fade in while rising a few pixels and growing slightly.
  const transform = [
    { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
    { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
  ];
  const current = pages[Math.min(page, pages.length - 1)];

  // Layout: a tappable backdrop closes it; nothing touchable wraps the carousel, so swipes reach it.
  // Taps on the card or between the buttons are caught, so a hand view behind stays open.
  return (
    <View style={[styles.scrim, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]} onStartShouldSetResponder={() => true}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View style={{ transform, opacity: rise }}>
        {carousel ? (
          <Animated.ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            // A horizontal ScrollView grows to fill the screen's height on iOS and Android: pin it to the card's size.
            style={{ width: pageW, height: cardWidth * CONFIG.ui.cardAspect, flexGrow: 0 }}
            scrollEventThrottle={16}
            contentOffset={{ x: startPage * pageW, y: 0 }}
            onLayout={() => startPage > 0 && scroller.current?.scrollTo({ x: startPage * pageW, animated: false })}
            // Follow the scroll only once it has stopped (`spotlightSettleMs` without moving): switching at the halfway
            // point, or at every card the swipe passed or bounced over, flipped the squares and buttons back and forth.
            // The gold square follows the swipe live (no re-render); the buttons switch once it lands.
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
            onMomentumScrollEnd={(e) => {
              if (settle.current) clearTimeout(settle.current);
              setPage(Math.round(e.nativeEvent.contentOffset.x / pageW));
            }}
          >
            {/* Tappable cards inside the scroller (not around it) catch taps without stealing swipes. */}
            {pages.map((p, i) => (
              <View key={i} style={{ width: pageW, alignItems: 'center' }}>
                <Pressable onPress={() => {}}>
                  <SpotlightCard def={p.def} width={cardWidth} live={p.live} uses={p.uses} era={era} />
                </Pressable>
              </View>
            ))}
          </Animated.ScrollView>
        ) : (
          <Pressable onPress={() => {}}>
            <SpotlightCard def={def} width={cardWidth} live={live} uses={uses} era={era} />
          </Pressable>
        )}
      </Animated.View>
      <Pressable onPress={() => {}} style={[styles.controls, { width: cardWidth }]}>
        {carousel && (
          <View style={styles.pager}>
            <Pressable onPress={() => go(page - 1)} hitSlop={12} accessibilityLabel="Previous card">
              <Text style={[styles.arrow, page === 0 && styles.arrowOff]}>‹</Text>
            </Pressable>
            <View style={styles.dots}>
              {pages.map((p, i) => (
                <Pressable key={i} onPress={() => go(i)} hitSlop={6} accessibilityLabel={p.def.name} style={styles.dotSlot}>
                  <View style={[styles.dot, { backgroundColor: typeColor(p.def) }, p.mark && styles.dotMark]} />
                </Pressable>
              ))}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pointer,
                  { transform: [{ translateX: scrollX.interpolate({ inputRange: [0, (pages.length - 1) * pageW], outputRange: [0, (pages.length - 1) * (DOT_SLOT + DOT_GAP)], extrapolate: 'clamp' }) }] },
                ]}
              />
            </View>
            <Pressable onPress={() => go(page + 1)} hitSlop={12} accessibilityLabel="Next card">
              <Text style={[styles.arrow, page === pages.length - 1 && styles.arrowOff]}>›</Text>
            </Pressable>
          </View>
        )}
        {note && page === 0 ? <Text style={styles.note}>{note}</Text> : null}
        {children}
        {(current.actions ?? []).map((a) => (
          <PixelButton key={a.label} label={a.label} primary={a.primary} disabled={a.disabled} onPress={a.onPress} />
        ))}
        {/* Keep the card still while paging: pad to the page with the most buttons. */}
        {Array.from({ length: Math.max(...pages.map((p) => p.actions?.length ?? 0)) - (current.actions?.length ?? 0) }, (_, i) => (
          <View key={`pad${i}`} style={styles.pad} pointerEvents="none">
            <PixelButton label=" " onPress={() => {}} />
          </View>
        ))}
        <PixelButton label="Close" onPress={onClose} />
      </Pressable>
    </View>
  );
}

/** Each page square's place in the row, and the space between them (the live square slides by their sum). */
const DOT_SLOT = 10;
const DOT_GAP = 10;
const pageWOf = (cardWidth: number) => cardWidth + CONFIG.ui.spotlightPageGap;

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.82)', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 16, zIndex: 20 },
  controls: { gap: 8 },
  note: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  arrow: { color: COLORS.gold, fontSize: 26, fontWeight: 'bold', paddingHorizontal: 10 },
  arrowOff: { opacity: 0.25 },
  pad: { opacity: 0 },
  dot: { width: 8, height: 8, backgroundColor: COLORS.border },
  dots: { flexDirection: 'row', alignItems: 'center', gap: DOT_GAP, marginTop: 8 },
  dotSlot: { width: DOT_SLOT, alignItems: 'center' },
  // A gold triangle pointing down at the current square: over the first slot, slid along by the scroll.
  pointer: { position: 'absolute', left: 0, top: -10, width: 0, height: 0, borderLeftWidth: DOT_SLOT / 2, borderRightWidth: DOT_SLOT / 2, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: COLORS.gold },
  // Still usable: a ring in the glow color around the square (filled gold too when it's the page you're on).
  // A card with an ability you can still use: a gold ring (like the gem and the usable chips).
  dotMark: { borderWidth: 2, borderColor: COLORS.gold, width: 10, height: 10 },
});
