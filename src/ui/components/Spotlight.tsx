import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONFIG } from '../../config';
import type { CardDef } from '../../engine';
import type { LiveNumbers } from '../cardStyle';
import { COLORS } from '../theme';
import { PixelButton } from './PixelButton';
import { SpotlightCard } from './SpotlightCard';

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
  /** The page to open on (0 = the first card). */
  startPage?: number;
  /** Extra controls under the card (the deck editor's − / +). */
  children?: React.ReactNode;
  onClose: () => void;
}

const native = Platform.OS !== 'web';

/**
 * A card in the spotlight: it fades in, big, in the middle of the screen. A unit (character + equipment) shows as a carousel. Buttons sit
 * under the card, never on it. Tap outside to close.
 */
export function Spotlight({ def, live, note, actions = [], mark, more = [], startPage = 0, children, onClose }: Props) {
  const { width, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Stay clear of the notch and the home bar.
  const height = screenHeight - insets.top - insets.bottom;
  const { spotlightMaxWidth } = CONFIG.ui;
  const pages: SpotlightPage[] = [{ def, live, actions, mark }, ...more];
  const carousel = pages.length > 1;
  // Room under the card: each button row, the carousel's arrows, a note, extra controls.
  const { spotlightGapSpace, spotlightButtonSpace, spotlightPagerSpace, spotlightExtraSpace } = CONFIG.ui;
  const buttons = Math.max(...pages.map((p) => p.actions?.length ?? 0)) + 1;
  const below = spotlightGapSpace + buttons * spotlightButtonSpace + (carousel ? spotlightPagerSpace : 0) + (note ? 20 : 0) + (children ? spotlightExtraSpace : 0);
  const cardWidth = Math.floor(Math.min(width - 48 - CONFIG.ui.spotlightPageGap, spotlightMaxWidth, (height - 32 - below) / CONFIG.ui.cardAspect));
  const [rise] = useState(() => new Animated.Value(0));
  const [page, setPage] = useState(startPage);
  const scroller = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    rise.setValue(0);
    Animated.timing(rise, { toValue: 1, duration: CONFIG.ui.spotlightInMs, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
  }, [def.id, rise]);

  // Each carousel page is the card plus a gap, so neighbouring cards don't touch.
  const pageW = cardWidth + CONFIG.ui.spotlightPageGap;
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
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            // A horizontal ScrollView grows to fill the screen's height on iOS and Android: pin it to the card's size.
            style={{ width: pageW, height: cardWidth * CONFIG.ui.cardAspect, flexGrow: 0 }}
            scrollEventThrottle={16}
            contentOffset={{ x: startPage * pageW, y: 0 }}
            onLayout={() => startPage > 0 && scroller.current?.scrollTo({ x: startPage * pageW, animated: false })}
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
          >
            {/* Tappable cards inside the scroller (not around it) catch taps without stealing swipes. */}
            {pages.map((p, i) => (
              <View key={i} style={{ width: pageW, alignItems: 'center' }}>
                <Pressable onPress={() => {}}>
                  <SpotlightCard def={p.def} width={cardWidth} live={p.live} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        ) : (
          <Pressable onPress={() => {}}>
            <SpotlightCard def={def} width={cardWidth} live={live} />
          </Pressable>
        )}
      </Animated.View>
      <Pressable onPress={() => {}} style={[styles.controls, { width: cardWidth }]}>
        {carousel && (
          <View style={styles.pager}>
            <Pressable onPress={() => go(page - 1)} hitSlop={12} accessibilityLabel="Previous card">
              <Text style={[styles.arrow, page === 0 && styles.arrowOff]}>‹</Text>
            </Pressable>
            {pages.map((p, i) => (
              <Pressable key={i} onPress={() => go(i)} hitSlop={6} accessibilityLabel={p.def.name}>
                <View style={[styles.dot, p.mark && styles.dotMark, i === page && styles.dotOn]} />
              </Pressable>
            ))}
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

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.82)', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 16, zIndex: 20 },
  controls: { gap: 8 },
  note: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  arrow: { color: COLORS.gold, fontSize: 26, fontWeight: 'bold', paddingHorizontal: 10 },
  arrowOff: { opacity: 0.25 },
  pad: { opacity: 0 },
  dot: { width: 8, height: 8, backgroundColor: COLORS.border },
  dotOn: { backgroundColor: COLORS.gold },
  // Still usable: a ring in the glow color around the square (filled gold too when it's the page you're on).
  dotMark: { borderWidth: 2, borderColor: COLORS.glow, width: 10, height: 10 },
});
