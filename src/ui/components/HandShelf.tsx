import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text } from 'react-native';
import { CONFIG } from '../../config';
import type { CardDef } from '../../engine';
import { holdsDraws, useGame } from '../../store/gameStore';
import { canPlay, handTargets } from '../interactions';
import { COLORS } from '../theme';
import { CardFace } from './CardFace';

const native = Platform.OS !== 'web';

interface Spot {
  x: number;
  rotate: number;
  drop: number;
}

/** Where each card of an arched hand of `count` cards sits on a shelf `width` wide. */
function arch(count: number, width: number): Spot[] {
  const { shelfCardWidth, shelfOverlap, shelfFanStepDeg, shelfFanMaxDeg, shelfFanDrop } = CONFIG.ui;
  const step = shelfCardWidth - shelfOverlap;
  const left = (width - (shelfCardWidth + step * (count - 1))) / 2;
  const mid = (count - 1) / 2;
  const tilt = mid > 0 ? Math.min(shelfFanStepDeg, shelfFanMaxDeg / mid) : 0;
  return Array.from({ length: count }, (_, i) => ({ x: left + i * step, rotate: (i - mid) * tilt, drop: (i - mid) * (i - mid) * shelfFanDrop }));
}

/**
 * One card of the shelf. It glides to its spot whenever the hand changes; a card being drawn slides in
 * from the right edge after `enterDelay` (a single draw waits for the others to make room; a deal of
 * several cards sends them in one right after another).
 */
function ShelfCard({ def, spot, shelfWidth, lift, glow, entering, enterDelay, enterMs, onLanded }: {
  def: CardDef;
  spot: Spot;
  shelfWidth: number;
  lift: number;
  glow?: boolean;
  entering: boolean;
  enterDelay: number;
  enterMs: number;
  onLanded: () => void;
}) {
  // Whether it's still sliding in, and its timing, are fixed when it appears: the queue moving on
  // (other cards landing) must not restart its flight.
  const flying = useRef(entering);
  const [timing] = useState({ delay: enterDelay, ms: enterMs });
  const [x] = useState(() => new Animated.Value(entering ? shelfWidth + 8 : spot.x));
  const [rotate] = useState(() => new Animated.Value(entering ? 12 : spot.rotate));
  const [drop] = useState(() => new Animated.Value(spot.drop));

  useEffect(() => {
    const { shelfMoveMs } = CONFIG.ui;
    const to = (v: Animated.Value, value: number, duration: number) =>
      Animated.timing(v, { toValue: value, duration, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    const move = (ms: number) => Animated.parallel([to(x, spot.x, ms), to(rotate, spot.rotate, ms), to(drop, spot.drop - lift, ms)]);
    if (flying.current)
      Animated.sequence([Animated.delay(timing.delay), move(timing.ms)]).start(({ finished }) => {
        if (!finished) return;
        flying.current = false;
        onLanded();
      });
    else move(shelfMoveMs).start();
  }, [spot.x, spot.rotate, spot.drop, lift, x, rotate, drop, onLanded, timing]);

  return (
    <Animated.View
      style={[
        styles.card,
        {
          transformOrigin: 'bottom',
          transform: [
            { translateX: x },
            { translateY: drop },
            { rotate: rotate.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
          ],
        },
      ]}
    >
      <CardFace def={def} width={CONFIG.ui.shelfCardWidth} glow={glow} />
    </Animated.View>
  );
}

/**
 * Your hand as an arched row of card tops. Tap it to open the hand big
 * (HandView), where a card can be put in the spotlight and played.
 */
export function HandShelf() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const selected = useGame((s) => s.selectedHand);
  const queue = useGame((s) => s.drawQueue);
  const gameNo = useGame((s) => s.gameNo);
  const { openHand, landDraw } = useGame.getState();
  const [width, setWidth] = useState(0);

  // Cards drawn at the end of a turn wait for the end-of-turn show before sliding in.
  const showing = useGame((s) => holdsDraws(s.show));
  // A deal of several cards (the opening hand) comes in all at once, each card a moment after the one
  // before, already at its final spot. A single draw: the hand makes room, then the card slides in.
  const [dealing, setDealing] = useState(false);
  if (!showing && queue.length > 1 && !dealing) setDealing(true);
  if (queue.length === 0 && dealing) setDealing(false);
  const hand = state.players[me].hand.filter((id) => !queue.includes(id) || (!showing && (dealing || id === queue[0])));
  const spots = arch(hand.length, width);

  return (
    <Pressable
      style={[styles.shelf, { height: CONFIG.ui.handShelfHeight }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onPress={() => hand.length && openHand(true)}
      accessibilityLabel="Your hand"
    >
      {width > 0 &&
        hand.map((id, i) => {
          const def = state.defs[state.cards[id].defId];
          const playable = handTargets(state, me, id).length > 0 || canPlay(state, me, id);
          const isSelected = selected === id;
          return (
            <ShelfCard
              // Card ids repeat between games: a new game's cards are new cards.
              key={`${gameNo}-${id}`}
              def={def}
              spot={spots[i]}
              shelfWidth={width}
              lift={isSelected ? 10 : 0}
              glow={isSelected || playable}
              entering={queue.includes(id)}
              enterDelay={dealing ? Math.max(0, queue.indexOf(id)) * CONFIG.ui.dealStaggerMs : CONFIG.ui.drawArrangeMs}
              enterMs={dealing ? CONFIG.ui.dealFlyMs : CONFIG.ui.drawFlyMs}
              onLanded={landDraw}
            />
          );
        })}
      {hand.length === 0 && queue.length === 0 && <Text style={styles.empty}>No cards in hand</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shelf: { overflow: 'hidden', backgroundColor: COLORS.bg, justifyContent: 'center' },
  card: { position: 'absolute', left: 0, top: 10 },
  empty: { color: COLORS.muted, fontSize: 11, alignSelf: 'center' },
});
