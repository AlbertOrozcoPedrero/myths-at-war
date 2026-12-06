import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import type { CardDef } from '../../engine';
import { holdsDraws, useGame } from '../../store/gameStore';
import { measureTargets, type Rect } from '../dropTargets';
import { fanSpots, moveTo, nearestSpot, orderedHand, shelfSpots, type HandSpot } from '../handLayout';
import { canPlay, handTargets, sceneOf } from '../interactions';
import type { SceneId } from '../scenes';
import { COLORS } from '../theme';
import { CardFace } from './CardFace';

const native = Platform.OS !== 'web';

/**
 * The hand's place in the board's column, under the scene. The cards themselves are drawn by HandLayer
 * over it; this only takes the room and opens the hand when tapped.
 */
export function HandShelf() {
  const empty = useGame((s) => s.game.players[s.me].hand.length === 0 && s.drawQueue.length === 0);
  const { openHand } = useGame.getState();
  return (
    <Pressable style={[styles.shelf, { height: CONFIG.ui.handShelfHeight }]} onPress={() => !empty && openHand(true)} accessibilityLabel="Your hand">
      {empty && <Text style={styles.empty}>No cards in hand</Text>}
    </Pressable>
  );
}

interface Drag {
  id: string;
  /** In the open hand, rearranging (`at` is where it would go), or pulled out over the board to play. */
  mode: 'arrange' | 'play';
  at: number;
}

/**
 * Your hand, drawn over the scene and the shelf. Closed, it's an arch of card tops on the shelf. Tapped,
 * it opens in place into a big fan (the board dims behind it). In the open hand:
 * - tap a card to look at it (the hand carousel in the spotlight);
 * - drag it sideways to rearrange the hand (your order is kept, UI only);
 * - drag it up out of the hand to play it: the hand folds away, the board goes to the zone with its
 *   targets and they glow; let go on one to play the card there (a design card plays anywhere on the
 *   board). Let go over the hand, or anywhere it can't go, and it comes back.
 */
export function HandLayer() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const view = useGame((s) => s.view);
  const queue = useGame((s) => s.drawQueue);
  const gameNo = useGame((s) => s.gameNo);
  const open = useGame((s) => s.handOpen);
  const order = useGame((s) => s.handOrder);
  const selected = useGame((s) => s.selectedHand);
  const { openHand, spotHand, landDraw, setHandOrder, selectHand, setView, dispatch, setDropHover } = useGame.getState();
  const hovering = useGame((s) => s.dropHover !== null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<Drag | null>(null);
  const layer = useRef<HostInstance>(null);
  // Set while a card is out over the board: where to go back to, and where its targets are (layer px).
  const play = useRef<{ backTo: SceneId; targets: Map<string, Rect> }>({ backTo: view, targets: new Map() });

  // Cards drawn at the end of a turn wait for the end-of-turn show before sliding in. A deal of several
  // cards (the opening hand) comes in all at once, each card a moment after the one before, already at
  // its final spot. A single draw: the hand makes room, then the card slides in.
  const showing = useGame((s) => holdsDraws(s.show));
  const [dealing, setDealing] = useState(false);
  if (!showing && queue.length > 1 && !dealing) setDealing(true);
  if (queue.length === 0 && dealing) setDealing(false);
  const inHand = state.players[me].hand.filter((id) => !queue.includes(id) || (!showing && (dealing || id === queue[0])));
  const hand = orderedHand(inHand, order);

  const { w, h } = size;
  const expanded = open && drag?.mode !== 'play';
  const fan = fanSpots(hand.length, w, h);
  const shelf = shelfSpots(hand.length, w, h);
  const laidOut = drag?.mode === 'arrange' ? moveTo(hand, drag.id, drag.at) : hand;
  const spotOf = (id: string): HandSpot => {
    const i = laidOut.indexOf(id);
    return (expanded ? fan.spots : shelf)[i];
  };
  const playable = (id: string) => handTargets(state, me, id).length > 0 || canPlay(state, me, id);

  // The scrim behind the open hand.
  const [shade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shade, { toValue: expanded ? 1 : 0, duration: CONFIG.ui.handOpenMs, useNativeDriver: native }).start();
  }, [expanded, shade]);

  /** Where the valid targets are, in layer px (measured again once the board has scrolled to them). */
  const measure = (ids: string[]) =>
    layer.current?.measureInWindow((lx, ly) =>
      measureTargets(ids).then((found) => {
        play.current.targets = new Map([...found].map(([id, r]) => [id, { ...r, x: r.x - lx, y: r.y - ly }]));
      }),
    );

  const startPlay = (id: string) => {
    setDrag((d) => d && { ...d, mode: 'play' });
    play.current = { backTo: view, targets: new Map() };
    const targets = handTargets(state, me, id);
    if (targets.length === 0) return;
    selectHand(id); // the targets glow, everything else dims
    // Go where the targets are: stay if this zone has one, else the first target's zone.
    const scenes = targets.map((t) => sceneOf(state, t)).filter((s): s is SceneId => !!s);
    const goTo = scenes.includes(view) ? view : scenes[0];
    if (goTo && goTo !== view) setView(goTo);
    measure(targets);
    setTimeout(() => measure(targets), CONFIG.ui.sceneScrollMs + 60);
  };

  /** The glowing card under this point, if any (a little margin makes it easy to hit). */
  const targetAt = (x: number, y: number): string | null => {
    const pad = 8;
    for (const [target, r] of play.current.targets)
      if (x >= r.x - pad && x <= r.x + r.width + pad && y >= r.y - pad && y <= r.y + r.height + pad) return target;
    return null;
  };

  const finish = (played: boolean) => {
    setDrag(null);
    setDropHover(null);
    if (played) {
      openHand(false);
      return;
    }
    selectHand(null);
    if (drag?.mode === 'play' && play.current.backTo !== useGame.getState().view) setView(play.current.backTo);
  };

  const handlers = {
    grab: (id: string) => setDrag({ id, mode: 'arrange', at: hand.indexOf(id) }),
    move: (id: string, x: number, y: number) => {
      if (!drag || drag.id !== id) return;
      if (drag.mode === 'play') {
        // Back down over the hand: it opens again and the card can be put back anywhere in it.
        if (y > h - CONFIG.ui.handShelfHeight) {
          finish(false);
          setDrag({ id, mode: 'arrange', at: nearestSpot(fan.spots, x, y) });
          return;
        }
        setDropHover(targetAt(x, y));
        return;
      }
      if (y < fan.top - CONFIG.ui.handPlayLift) return startPlay(id);
      const at = nearestSpot(fan.spots, x, y);
      if (at !== drag.at) setDrag({ ...drag, at });
    },
    drop: (id: string, x: number, y: number) => {
      if (!drag || drag.id !== id) return;
      if (drag.mode === 'arrange') {
        setHandOrder(moveTo(hand, id, drag.at));
        return setDrag(null);
      }
      // Back over the hand: changed your mind.
      if (y > h - CONFIG.ui.handShelfHeight) return finish(false);
      const target = targetAt(x, y);
      if (target) return finish(dispatch({ type: 'equip', player: me, card: id, target }));
      if (canPlay(state, me, id)) return finish(dispatch({ type: 'playCard', player: me, card: id }));
      finish(false);
    },
    tap: (id: string) => spotHand(id),
    cancel: () => finish(false),
  };

  const held = drag && state.cards[drag.id] ? drag : null;
  const hint = !held
    ? null
    : held.mode === 'arrange'
      ? null
      : handTargets(state, me, held.id).length > 0
        ? hovering
          ? 'Let go to equip it'
          : 'Drop it on a glowing card'
        : canPlay(state, me, held.id)
          ? 'Let go to play it'
          : 'You can’t play this now';

  return (
    <View ref={layer} style={styles.layer} pointerEvents="box-none" onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Animated.View pointerEvents={expanded ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { opacity: shade }]}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(8,6,12,${CONFIG.ui.handScrim})` }]} onPress={() => openHand(false)} accessibilityLabel="Close hand" />
        {w > 0 && hand.length > 0 && (
          <Text style={[styles.hint, { top: Math.max(4, fan.top - 26) }]}>Tap to look · drag sideways to rearrange · drag up to play</Text>
        )}
      </Animated.View>
      {hint && (
        <View style={styles.playHint} pointerEvents="none">
          <Text style={styles.playHintText}>{hint}</Text>
        </View>
      )}
      {held?.mode === 'play' && (
        // Over the folded hand: let go here to keep the card.
        <View style={[styles.cancelZone, { height: CONFIG.ui.handShelfHeight }]} pointerEvents="none">
          <Text style={styles.cancelText}>Drop here to keep it</Text>
        </View>
      )}
      {w > 0 &&
        // Always in the same order (moving a held card's view would drop the finger); the held card is
        // drawn over the others by its zIndex.
        hand.map((id) => {
          const spot = spotOf(id);
          if (!spot) return null;
          const dragging = held?.id === id;
          return (
            <HandCard
              // Card ids repeat between games: a new game's cards are new cards.
              key={`${gameNo}-${id}`}
              id={id}
              def={state.defs[state.cards[id].defId]}
              spot={spot}
              layerWidth={w}
              glow={selected === id || playable(id)}
              enabled={expanded || dragging}
              dragging={dragging}
              seeThrough={dragging && hovering}
              heldScale={dragging && held.mode === 'play' ? fan.spots[0].scale * CONFIG.ui.handDragScale * (hovering ? CONFIG.ui.dropHoverHeldScale : 1) : spot.scale * 1.08}
              entering={queue.includes(id)}
              enterDelay={dealing ? Math.max(0, queue.indexOf(id)) * CONFIG.ui.dealStaggerMs : CONFIG.ui.drawArrangeMs}
              enterMs={dealing ? CONFIG.ui.dealFlyMs : CONFIG.ui.drawFlyMs}
              onLanded={landDraw}
              handlers={handlers}
            />
          );
        })}
    </View>
  );
}

type Handlers = {
  grab: (id: string) => void;
  move: (id: string, x: number, y: number) => void;
  drop: (id: string, x: number, y: number) => void;
  tap: (id: string) => void;
  cancel: () => void;
};

/**
 * One hand card. It glides to its spot whenever the hand changes (closed, open, rearranged); a card being
 * drawn slides in from the right edge after `enterDelay`. While dragged it follows the finger, upright.
 */
function HandCard({ id, def, spot, layerWidth, glow, enabled, dragging, seeThrough, heldScale, entering, enterDelay, enterMs, onLanded, handlers }: {
  id: string;
  def: CardDef;
  spot: HandSpot;
  layerWidth: number;
  glow: boolean;
  enabled: boolean;
  dragging: boolean;
  /** Held over a target: see-through, so the target shows under it. */
  seeThrough: boolean;
  heldScale: number;
  entering: boolean;
  enterDelay: number;
  enterMs: number;
  onLanded: () => void;
  handlers: Handlers;
}) {
  const W = CONFIG.ui.handMaxCardWidth;
  const H = W * CONFIG.ui.cardAspect;
  // Whether it's still sliding in, and its timing, are fixed when it appears: the queue moving on
  // (other cards landing) must not restart its flight.
  const flying = useRef(entering);
  const [timing] = useState({ delay: enterDelay, ms: enterMs });
  const [x] = useState(() => new Animated.Value((entering ? layerWidth + W : spot.x) - W / 2));
  const [y] = useState(() => new Animated.Value(spot.y - H / 2));
  const [rotate] = useState(() => new Animated.Value(entering ? 12 : spot.rotate));
  const [scale] = useState(() => new Animated.Value(spot.scale));

  useEffect(() => {
    const to = (v: Animated.Value, value: number, duration: number) =>
      Animated.timing(v, { toValue: value, duration, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    if (dragging) {
      // Held: upright, a little bigger (or smaller over the board, to see where it goes).
      const anim = Animated.parallel([to(rotate, 0, 120), to(scale, heldScale, 160)]);
      anim.start();
      return () => anim.stop();
    }
    const move = (ms: number) => Animated.parallel([to(x, spot.x - W / 2, ms), to(y, spot.y - H / 2, ms), to(rotate, spot.rotate, ms), to(scale, spot.scale, ms)]);
    if (flying.current) {
      const anim = Animated.sequence([Animated.delay(timing.delay), move(timing.ms)]);
      anim.start(({ finished }) => {
        if (!finished) return;
        flying.current = false;
        onLanded();
      });
      return () => anim.stop();
    }
    const anim = move(CONFIG.ui.handOpenMs);
    anim.start();
    return () => anim.stop();
  }, [spot.x, spot.y, spot.rotate, spot.scale, dragging, heldScale, x, y, rotate, scale, onLanded, timing, W, H]);

  // The gesture reads the latest props (the hand changes while a card is held).
  const live = useRef({ id, spot, enabled, handlers });
  useEffect(() => {
    live.current = { id, spot, enabled, handlers };
  });
  // The handlers only read the refs while a finger moves, never while drawing.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    let from = { x: 0, y: 0 };
    let moved = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => live.current.enabled,
      onMoveShouldSetPanResponder: () => live.current.enabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        from = { x: live.current.spot.x, y: live.current.spot.y };
        moved = false;
      },
      onPanResponderMove: (_, g) => {
        if (!moved && Math.hypot(g.dx, g.dy) < CONFIG.ui.handDragSlop) return;
        if (!moved) {
          moved = true;
          live.current.handlers.grab(live.current.id);
        }
        x.setValue(from.x + g.dx - W / 2);
        y.setValue(from.y + g.dy - H / 2);
        live.current.handlers.move(live.current.id, from.x + g.dx, from.y + g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (moved) live.current.handlers.drop(live.current.id, from.x + g.dx, from.y + g.dy);
        else live.current.handlers.tap(live.current.id);
      },
      onPanResponderTerminate: () => moved && live.current.handlers.cancel(),
    });
  });

  return (
    <Animated.View
      {...pan.panHandlers}
      pointerEvents={enabled ? 'auto' : 'none'}
      accessibilityLabel={def.name}
      style={[
        styles.card,
        { width: W, height: H, zIndex: dragging ? 3 : 1, opacity: seeThrough ? CONFIG.ui.dropHoverHeldOpacity : 1 },
        // Held up over the board, it casts a shadow.
        dragging && { borderRadius: 3, boxShadow: CONFIG.ui.heldShadow },
        {
          transform: [
            { translateX: x },
            { translateY: y },
            { rotate: rotate.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
            { scale },
          ],
        },
      ]}
    >
      <CardFace def={def} width={W} glow={glow} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // See-through: the board's background runs on under the hand.
  shelf: { justifyContent: 'center' },
  empty: { color: COLORS.muted, fontSize: 11, alignSelf: 'center' },
  // Above the scene's own panels (choices, prompts), below the menus and card views opened over the board.
  layer: { ...StyleSheet.absoluteFill, zIndex: 8, overflow: 'hidden' },
  card: { position: 'absolute', left: 0, top: 0 },
  hint: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: COLORS.muted, fontSize: 12 },
  playHint: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: 'rgba(20,17,28,0.94)', borderColor: COLORS.gold, borderWidth: 2, paddingHorizontal: 12, paddingVertical: 6 },
  playHintText: { color: COLORS.gold, fontWeight: 'bold' },
  cancelZone: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderColor: COLORS.border, backgroundColor: 'rgba(20,17,28,0.82)' },
  cancelText: { color: COLORS.text, fontSize: 12, fontWeight: 'bold' },
});
