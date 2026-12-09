import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import type { CardDef } from '../../engine';
import { holdsDraws, useGame } from '../../store/gameStore';
import { measureTargets, type Rect } from '../dropTargets';
import { fanSpots, moveTo, nearestSpot, orderedHand, shelfSpots, type HandSpot } from '../handLayout';
import { canPlay, choiceOptions, handTargets, isHandPick, sceneOf } from '../interactions';
import type { SceneId } from '../scenes';
import { COLORS } from '../theme';
import { CardFace } from './CardFace';
import { LiftAndBurn } from './EventBurn';
import { eventMs } from '../revealPlan';
import { PixelButton } from './PixelButton';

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
 * When a choice is about cards in your hand (discard down to the limit, "discard a card"), the hand opens by itself
 * and its cards are picked instead: tap one to pick it (it stands up, marked ✕), tap it again to put it back, hold
 * one to look at it. The button above the fan confirms.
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
  const { openHand, spotHand, landDraw, setHandOrder, selectHand, setView, dispatch, setDropHover, togglePick } = useGame.getState();
  const picked = useGame((s) => s.picked);
  const anyShow = useGame((s) => s.show.length > 0);
  // A choice of cards in your hand is made here, once nothing else is playing.
  const picking = !anyShow && isHandPick(state, me);
  const options = choiceOptions(state, me);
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
    const spot = (expanded ? fan.spots : shelf)[i];
    // A picked card stands up out of the fan.
    return spot && expanded && picking && picked.includes(id) ? { ...spot, y: spot.y - CONFIG.ui.handPickLift } : spot;
  };
  // Picking: the choice and its button sit just above the fan (and the cards lifted out of it).
  const pickBarBottom = Math.max(110, fan.top - CONFIG.ui.handPickLift - 10);
  const pending = state.pending;
  const verb = pending && /discard/i.test(pending.prompt) ? 'Discard' : 'Choose';
  const need = { min: pending?.min ?? pending?.max ?? 1, max: pending?.max ?? 1 };
  const ready = picking && picked.length >= need.min && picked.length <= need.max;

  // Cards you discard from your hand float up above it and burn away.
  const [burns, setBurns] = useState<Burning[]>([]);
  const lastSpots = useRef(new Map<string, HandSpot>());
  const lastHand = useRef(state.players[me].hand);
  useEffect(() => {
    const now = state.players[me].hand;
    const gone = lastHand.current.filter((id) => !now.includes(id));
    lastHand.current = now;
    const pl = state.players[me];
    const burnt = gone.filter((id) => lastSpots.current.has(id) && (pl.designDiscard.includes(id) || pl.godsDiscard.includes(id)));
    if (burnt.length === 0 || w === 0) return;
    const from = burnt.map((id) => lastSpots.current.get(id)!);
    const scale = Math.max(...from.map((f) => f.scale));
    const cw = CONFIG.ui.handMaxCardWidth * scale;
    const step = Math.min(cw + 10, (w - 24 - cw) / Math.max(1, burnt.length - 1));
    const y = h - CONFIG.ui.handShelfHeight - (cw * CONFIG.ui.cardAspect) / 2 - CONFIG.ui.handBurnRise;
    const added = burnt.map((id, i) => ({ key: `${gameNo}-${id}`, def: state.defs[state.cards[id].defId], from: from[i], to: { x: w / 2 + (i - (burnt.length - 1) / 2) * step, y, scale } }));
    // After this commit: a new layer, not part of the render that removed the cards.
    const t = setTimeout(() => setBurns((b) => [...b, ...added]), 0);
    return () => clearTimeout(t);
  }, [state, me, w, h, gameNo]);

  // The hand opens by itself when the choice is in it.
  useEffect(() => {
    if (picking) openHand(true);
  }, [picking, openHand]);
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
      if (y < fan.top - CONFIG.ui.handPlayLift) return picking ? undefined : startPlay(id);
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
    tap: (id: string) => (picking && options.has(id) ? togglePick(id) : spotHand(id)),
    look: (id: string) => spotHand(id),
    cancel: () => finish(false),
  };

  // Where each card was drawn, for a card leaving the hand (read by the effect above, after the next change).
  useEffect(() => {
    lastSpots.current = new Map(hand.map((id) => [id, spotOf(id)] as const).filter(([, sp]) => !!sp));
  });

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
        {w > 0 && hand.length > 0 && !picking && (
          <Text style={[styles.hint, { top: Math.max(4, fan.top - 26) }]}>Tap to look · drag sideways to rearrange · drag up to play</Text>
        )}
      </Animated.View>
      {picking && expanded && w > 0 && pending && (
        <>
          <View style={[styles.pickBar, { top: pickBarBottom - 96 }]} pointerEvents="box-none">
            <Text style={styles.pickTitle}>{pending.prompt}</Text>
            <Text style={styles.pickText}>Tap cards to pick them · hold one to read it</Text>
            <PixelButton
              primary
              disabled={!ready}
              label={ready ? `${verb}${picked.length > 1 ? ` ${picked.length} cards` : ''}` : `Pick ${need.min === need.max ? need.max : `${need.min}–${need.max}`} (${picked.length})`}
              onPress={() => {
                if (!ready) return;
                openHand(false);
                dispatch({ type: 'choose', player: me, cards: picked });
              }}
            />
          </View>
        </>
      )}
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
      {burns.map((b) => (
        <HandBurn key={b.key} burning={b} onDone={() => setBurns((all) => all.filter((x) => x.key !== b.key))} />
      ))}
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
              glow={picking ? false : selected === id || playable(id)}
              marked={picking && picked.includes(id)}
              dim={picking && expanded && !options.has(id)}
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

interface Burning {
  key: string;
  def: CardDef;
  from: HandSpot;
  to: { x: number; y: number; scale: number };
}

/** A card discarded from your hand: it floats up straight above the hand, then lifts and burns away there. */
function HandBurn({ burning, onDone }: { burning: Burning; onDone: () => void }) {
  const u = CONFIG.ui;
  const W = u.handMaxCardWidth;
  const H = W * u.cardAspect;
  const { from, to, def } = burning;
  const [float] = useState(() => new Animated.Value(0));
  const [done] = useState(() => new Animated.Value(0));
  const [burn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: u.handBurnFloatMs, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.parallel([
        Animated.timing(done, { toValue: 1, duration: eventMs(), easing: Easing.linear, useNativeDriver: false }),
        Animated.sequence([Animated.delay(u.eventBurnDelayMs), Animated.timing(burn, { toValue: 1, duration: u.eventBurnMs, easing: Easing.linear, useNativeDriver: false })]),
      ]),
    ]);
    anim.start(({ finished }) => finished && onDone());
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (a: number, b: number) => float.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.card,
        { width: W, height: H, zIndex: 4 },
        { transform: [{ translateX: go(from.x - W / 2, to.x - W / 2) }, { translateY: go(from.y - H / 2, to.y - H / 2) }, { rotate: go(from.rotate, 0).interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) }, { scale: go(from.scale, to.scale) }] },
      ]}
    >
      <LiftAndBurn done={done} burn={burn} def={def} width={W} height={H} />
    </Animated.View>
  );
}

type Handlers = {
  grab: (id: string) => void;
  look: (id: string) => void;
  move: (id: string, x: number, y: number) => void;
  drop: (id: string, x: number, y: number) => void;
  tap: (id: string) => void;
  cancel: () => void;
};

/**
 * One hand card. It glides to its spot whenever the hand changes (closed, open, rearranged); a card being
 * drawn slides in from the right edge after `enterDelay`. While dragged it follows the finger, upright.
 */
function HandCard({ id, def, spot, layerWidth, glow, marked, dim, enabled, dragging, seeThrough, heldScale, entering, enterDelay, enterMs, onLanded, handlers }: {
  id: string;
  def: CardDef;
  spot: HandSpot;
  layerWidth: number;
  glow: boolean;
  /** Picked for a choice (a discard): marked with a red ✕. */
  marked: boolean;
  /** Can't be picked for the choice now. */
  dim: boolean;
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
    let looked = false;
    let hold: ReturnType<typeof setTimeout> | null = null;
    const stopHold = () => {
      if (hold) clearTimeout(hold);
      hold = null;
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => live.current.enabled,
      onMoveShouldSetPanResponder: () => live.current.enabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        from = { x: live.current.spot.x, y: live.current.spot.y };
        moved = false;
        looked = false;
        // Held still: show it big.
        stopHold();
        hold = setTimeout(() => {
          looked = true;
          live.current.handlers.look(live.current.id);
        }, CONFIG.ui.handLongPressMs);
      },
      onPanResponderMove: (_, g) => {
        if (looked || (!moved && Math.hypot(g.dx, g.dy) < CONFIG.ui.handDragSlop)) return;
        if (!moved) {
          stopHold();
          moved = true;
          live.current.handlers.grab(live.current.id);
        }
        x.setValue(from.x + g.dx - W / 2);
        y.setValue(from.y + g.dy - H / 2);
        live.current.handlers.move(live.current.id, from.x + g.dx, from.y + g.dy);
      },
      onPanResponderRelease: (_, g) => {
        stopHold();
        if (looked) return;
        if (moved) live.current.handlers.drop(live.current.id, from.x + g.dx, from.y + g.dy);
        else live.current.handlers.tap(live.current.id);
      },
      onPanResponderTerminate: () => {
        stopHold();
        if (moved) live.current.handlers.cancel();
      },
    });
  });

  return (
    <Animated.View
      {...pan.panHandlers}
      pointerEvents={enabled ? 'auto' : 'none'}
      accessibilityLabel={def.name}
      style={[
        styles.card,
        { width: W, height: H, zIndex: dragging ? 3 : 1, opacity: seeThrough ? CONFIG.ui.dropHoverHeldOpacity : dim ? CONFIG.ui.dimOpacity : 1 },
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
      {/* No gem in the hand (the user's call, 2026-12-09): `glow` only decides what a tap or drag can do. */}
      <CardFace def={def} width={W} />
      {marked && (
        <View pointerEvents="none" style={styles.marked}>
          <View style={styles.markBadge}>
            <Text style={styles.markText}>✕</Text>
          </View>
        </View>
      )}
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
  pickBar: { position: 'absolute', left: 16, right: 16, height: 96, zIndex: 2, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  pickTitle: { color: COLORS.gold, fontWeight: 'bold', fontSize: 15, textAlign: 'center' },
  pickText: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
  // The ✕ sits at the top left: the part of a card the fan leaves showing.
  marked: { ...StyleSheet.absoluteFill, borderWidth: 3, borderColor: '#e0483a', borderRadius: 4, backgroundColor: 'rgba(90,10,10,0.3)', padding: 4 },
  markBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#e0483a', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
});
