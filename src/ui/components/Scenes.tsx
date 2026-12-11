import { useEffect, useRef, useState, type ReactNode } from 'react';
import { typeColor } from '../cardStyle';
import { useFanHole } from '../fanHole';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import { actingPlayers, armyAttack, other, type GameState, type Oracle, type PlayerId } from '../../engine';
import { useGame, type ShowStep } from '../../store/gameStore';
import { measureTargets, registerDropTarget, type Rect } from '../dropTargets';
import { moveTo, nearestSpot, orderedHand } from '../handLayout';
import { activeCards, usesLeft, cardActions, usableGear, choiceOptions, gearOptions, handTargets, isMultiPick, oracleAction, passedPlayer, battleResources } from '../interactions';
import { bannerKey } from '../phaseLabel';
import { compactOrder, stackCards } from '../stacks';
import { destroyedBetween } from '../destroyed';
import { burnValues, CardBurn, GearBurn, ghostStyle, type BurnValues } from './BoardBurn';
import type { SceneId } from '../scenes';
import { COLORS } from '../theme';
import { CardFace } from './CardFace';
import { CardToken } from './CardToken';
import { FitGrid } from './FitGrid';
import { Grab } from './Grab';
import { OraclePile } from './OraclePile';
import { BoardFx } from '../fx/BoardFx';
import { ClipContext, setClip } from '../fx/registry';
import { shakes, shakeX } from '../fx/impact';
import { PhaseLine } from './PhaseBanner';

const LONG_PRESS_MS = 300;

/** A card of yours picked up on the board: to put it somewhere else in its row, or (Assignment) to send it to battle. */
interface BoardDrag {
  id: string;
  /** Where it was picked up: a row of your cards, or the face-up top of one of your oracles. */
  zone: 'pantheon' | 'battle' | 'oracles';
  /** Where it was picked up, in scene px. */
  rect: Rect;
  /** The row's order when it was picked up, and where each place is (scene px). */
  base: string[];
  slots: Rect[];
  at: number;
  /** Let go, sliding into its place: no held shadow any more (it showed over the other cards). */
  landing?: boolean;
  /**
   * Over the enemy's half (the top one) with a card that can go somewhere from there: letting go sends
   * a pantheon card to battle (Assignment) or discards an oracle card (Distribution).
   */
  assign: boolean;
}

/** One full-screen scene: opponent on top, you on the bottom. */
export function Scene({ scene }: { scene: SceneId }) {
  const live = useGame((s) => s.game);
  const show = useGame((s) => s.show[0]);
  const nextReveal = useGame((s) => s.show.find((st): st is Extract<ShowStep, { kind: 'reveal' }> => st.kind === 'reveal'));
  // During the end-of-turn show nothing is playable; the resolution shows the armies as they fought.
  const showing = !!show;
  const state = show?.kind === 'resolution' ? show.before : live;
  const me = useGame((s) => s.me);
  const selectedHand = useGame((s) => s.selectedHand);
  const { dispatch, openMenu, inspect, selectHand, togglePick } = useGame.getState();
  const picked = useGame((s) => s.picked);
  const menuCard = useGame((s) => s.menuCard);
  // A unit fan open on a character on this board: which half it's in (that half rises over the board's dim).
  const fanCard = menuCard ? state.cards[menuCard] : undefined;
  const fanSide = fanCard && (state.players[fanCard.owner].pantheon.includes(menuCard!) || state.players[fanCard.owner].battlefield.includes(menuCard!)) ? fanCard.owner : null;
  const fanOn = fanSide !== null;
  const dropHover = useGame((s) => s.dropHover);
  const boardOrder = useGame((s) => s.boardOrder);
  const { setBoardOrder } = useGame.getState();
  // This phase's banner has played (it waits for the opening deal first).
  const bannerPlayed = useGame((s) => s.bannerDone === bannerKey(s.gameNo, s.game, s.show[0]));

  const opp = other(me);
  const side = (p: PlayerId) => (p === me ? COLORS.me : COLORS.opponent);

  // Destroyed cards burn where they were (`BoardBurn`): kept here, drawn from the state before, until their fire is out.
  const gameNo = useGame((s) => s.gameNo);
  const [dying, setDying] = useState<{ id: string; p: PlayerId; zone: 'pantheon' | 'battle'; at: number; prev: GameState; fx: BurnValues }[]>([]);
  const [dyingGear, setDyingGear] = useState<{ id: string; carrier: string; prev: GameState }[]>([]);
  // Worked out while rendering (React's way to react to a changed value), not in an effect: the burning copy must
  // replace the card in the same frame, or the card blinks out for a frame first.
  const [seenGame, setSeenGame] = useState({ game: live, gameNo });
  if (seenGame.game !== live || seenGame.gameNo !== gameNo) {
    setSeenGame({ game: live, gameNo });
    if (seenGame.gameNo !== gameNo) {
      setDying([]);
      setDyingGear([]);
    } else {
      const gone = destroyedBetween(seenGame.game, live);
      if (gone.cards.length) setDying((d) => [...d, ...gone.cards.map((c) => ({ ...c, prev: seenGame.game, fx: burnValues() }))]);
      if (gone.gear.length) setDyingGear((d) => [...d, ...gone.gear.map((g) => ({ ...g, prev: seenGame.game }))]);
    }
  }
  const active = showing ? new Set<string>() : activeCards(state, me, selectedHand);
  // How many abilities each unit still has to use (its own and its equipment's): the gem shows the number.
  // Kept while a hand card is held too: the board's gems and gold frames stay as they are (the user's call, 2026-12-09).
  const left = showing ? null : usesLeft(state, me);
  // With its fan open (the card shows through the dim), a character counts only its own: the pieces show theirs.
  const usesOf = (id: string) => (id === menuCard ? left?.own.get(id) : left?.unit.get(id));
  const options = showing ? new Set<string>() : choiceOptions(state, me);
  // Who has to act now (both, in Fast assign): their half glows. Not during a show.
  const toAct = showing || state.phase === 'gameOver' ? [] : actingPlayers(state);
  // While you pick a target (a choice, or equipping), everything that isn't one fades back.
  const targeting = (!!state.pending && options.size > 0) || !!selectedHand;
  const pick = (id: string) => (isMultiPick(state) ? togglePick(id) : dispatch({ type: 'choose', player: me, cards: [id] }));
  const key = (zone: SceneId, p: PlayerId) => `${zone}-${p === me ? 'me' : 'opp'}`;

  const pressCard = (id: string) => {
    // Letting go of a card you moved isn't a tap (the browser still sends a click).
    if (justDropped.current) return;
    if (state.pending) {
      // A character whose equipment or summons may be picked fans them out (it gets a Choose button if it may be picked too).
      if (gearOptions(state, me, id).length > 0) openMenu(id);
      else if (options.has(id)) pick(id);
      else inspect(id);
      return;
    }
    if (selectedHand) {
      if (handTargets(state, me, selectedHand).includes(id)) dispatch({ type: 'equip', player: me, card: selectedHand, target: id });
      else selectHand(null);
      return;
    }
    // A character of yours (its buttons always show, greyed when not usable), one with equipment to look at, or
    // anything with something to do fans out / opens its menu (`UnitFan`); else it's read.
    const c = state.cards[id];
    const character = state.defs[c.defId].kind === 'character';
    if (cardActions(state, me, id).length > 0 || (character && (c.owner === me || c.attachments.length > 0))) openMenu(id);
    else inspect(id);
  };

  const pressOracle = (p: PlayerId, i: number, o: Oracle) => {
    if (justDropped.current) return; // letting go of a dragged card isn't a tap
    if (o.cards[0] && options.has(o.cards[0])) return pick(o.cards[0]); // face-down tops can be picked too (Kremlin, The Crypt)
    const action = p === me ? oracleAction(state, me, i) : null;
    if (action) dispatch(action);
    else if (o.revealed && o.cards[0]) inspect(o.cards[0]);
  };

  // ---- Picking up your own cards on the board ----
  const root = useRef<HostInstance>(null);
  const [drag, setDrag] = useState<BoardDrag | null>(null);
  const dragRef = useRef<BoardDrag | null>(null);
  const justDropped = useRef(false);
  const [lift] = useState(() => new Animated.ValueXY());
  // The held card's size: a little bigger while held, back to normal as it slides into its new place.
  const [liftScale] = useState(() => new Animated.Value(1));
  // Sliding into its new place after you let go (a new grab waits for it).
  const landing = useRef(false);
  const [sceneBox, setSceneBox] = useState({ w: 0, h: 0 });
  const putDrag = (d: BoardDrag | null) => {
    if (!d && dragRef.current) {
      justDropped.current = true;
      setTimeout(() => (justDropped.current = false), 400);
    }
    dragRef.current = d;
    setDrag(d);
  };
  const canDrag = !showing && !state.pending && !selectedHand;
  const canAssign = (id: string) => cardActions(state, me, id).some((a) => a.type === 'assign' && a.card === id);
  const canDiscard = (id: string) => cardActions(state, me, id).some((a) => a.type === 'discardOracle' && a.card === id);
  /** What letting go in the top half does with this card, if anything. */
  const sendsUp = (d: { id: string; zone: BoardDrag['zone'] }) => (d.zone === 'oracles' ? canDiscard(d.id) : d.zone === 'pantheon' && canAssign(d.id));
  /** The row in your order: places you've arranged are kept, new cards go last. */
  const rowOf = (zone: 'pantheon' | 'battle', ids: string[]) => orderedHand(ids, boardOrder[zone]);
  // What else keeps two otherwise identical cards in separate stacks.
  // Fast assign: the opponent's picks stay hidden until both have passed.
  const seenAssigned = (id: string) => state.assigned.includes(id) && !(state.fastAssign && state.phase === 'assignment' && state.cards[id]?.owner !== me);
  const stackExtra = (id: string) => `${active.has(id)}${picked.includes(id)}${seenAssigned(id)}`;
  // A crowded pantheon keeps each stack's cards together in the board's order (see `compactOrder`).
  const crowdedPantheon = (p: PlayerId) => state.players[p].pantheon.length >= CONFIG.ui.crowdedFrom;
  const orders = ([me, opp] as PlayerId[]).map((p) => {
    const now = rowOf('pantheon', state.players[p].pantheon);
    return { now, kept: crowdedPantheon(p) ? compactOrder(state, now, stackExtra) : now };
  });
  const regroup = orders.some((o) => o.kept.join() !== o.now.join()) ? orders.flatMap((o) => o.kept) : null;
  useEffect(() => {
    if (regroup && !drag) setBoardOrder('pantheon', regroup);
  }, [regroup?.join(), drag, setBoardOrder]); // eslint-disable-line react-hooks/exhaustive-deps

  const grabHandlers = (id: string, zone: BoardDrag['zone'], ids: string[]) => ({
    grab: () => {
      if (landing.current) return;
      lift.setValue({ x: 0, y: 0 });
      liftScale.setValue(CONFIG.ui.dragLiftScale);
      const base = zone === 'oracles' ? [id] : rowOf(zone, ids);
      root.current?.measureInWindow((sx, sy) =>
        measureTargets(base).then((found) => {
          const at = (r: Rect): Rect => ({ ...r, x: r.x - sx, y: r.y - sy });
          const rect = found.get(id);
          if (!rect) return;
          putDrag({ id, zone, rect: at(rect), base, slots: base.map((b) => at(found.get(b) ?? rect)), at: base.indexOf(id), assign: false });
        }),
      );
    },
    move: (dx: number, dy: number) => {
      lift.setValue({ x: dx, y: dy });
      const d = dragRef.current;
      if (!d) return;
      const x = d.rect.x + d.rect.width / 2 + dx;
      const y = d.rect.y + d.rect.height / 2 + dy;
      // Up into the enemy's half (the top one) during Assignment: off to battle.
      const assign = sendsUp(d) && y < sceneBox.h / 2;
      const at = assign || d.zone === 'oracles' ? d.at : nearestSpot(d.slots.map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2, rotate: 0, scale: 1 })), x, y);
      if (assign !== d.assign || at !== d.at) putDrag({ ...d, assign, at });
    },
    drop: () => {
      const d = dragRef.current;
      if (!d) return;
      if (d.assign) {
        putDrag(null);
        dispatch(d.zone === 'oracles' ? { type: 'discardOracle', player: me, card: d.id } : { type: 'assign', player: me, card: d.id });
        return;
      }
      // It slides into the place it's going to (the others already made room there), then the board takes it back.
      const to = d.zone === 'oracles' ? d.rect : d.slots[d.at] ?? d.rect;
      landing.current = true;
      putDrag({ ...d, landing: true });
      // Letting go isn't a tap: ignore the press it ends with (the drag only ends once it has landed).
      justDropped.current = true;
      setTimeout(() => (justDropped.current = false), CONFIG.ui.dragLandMs + 400);
      Animated.parallel([
        Animated.timing(lift, { toValue: { x: to.x - d.rect.x, y: to.y - d.rect.y }, duration: CONFIG.ui.dragLandMs, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
        Animated.timing(liftScale, { toValue: 1, duration: CONFIG.ui.dragLandMs, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      ]).start(() => {
        landing.current = false;
        putDrag(null);
        if (d.zone !== 'oracles') setBoardOrder(d.zone, moveTo(d.base, d.id, d.at));
      });
    },
    cancel: () => putDrag(null),
  });

  // `guests`: cards that live elsewhere but show here too (battle resources on the Battlefield): drawn like the rest
  // but not dragged, and not registered as drop targets (their own place is the pantheon).
  const cards = (zone: SceneId, p: PlayerId, all: string[], empty: string, guests: string[] = []) => {
    // A crowded pantheon puts its tired characters in a small back row at the far edge, so the ready ones get the room.
    // (Off for now: `tiredRowFrom` 0.)
    const crowded = zone === 'pantheon' && all.length >= CONFIG.ui.crowdedFrom;
    const backRow = crowded && CONFIG.ui.tiredRowFrom > 0 && all.length >= CONFIG.ui.tiredRowFrom ? all.filter((id) => state.cards[id].tired) : [];
    const rest = backRow.length > 0 ? all.filter((id) => !state.cards[id].tired) : all;
    // A crowded pantheon shows identical characters as one card with ×N (glowing or picked ones stack apart).
    const stacks = crowded ? stackCards(state, rowOf('pantheon', rest), stackExtra) : null;
    const count = new Map(stacks?.map((g) => [g.id, g.count]));
    // Tapping a stack acts on its last card, so the one that changes lands right after the stack.
    const actOn = new Map(stacks?.map((g) => [g.id, g.members[g.members.length - 1]]));
    const members = new Map(stacks?.filter((g) => g.count > 1).map((g) => [g.id, g.members]));
    const ids = stacks ? stacks.map((g) => g.id) : rest;
    const row = zone === 'oracles' ? ids : rowOf(zone, ids);
    const mine = p === me && zone !== 'oracles';
    // While one of these is held, the others make room where it would go.
    const laidOut = drag && mine && drag.zone === zone ? moveTo(drag.base, drag.id, drag.assign ? drag.base.indexOf(drag.id) : drag.at) : row;
    // Destroyed cards keep their place while they burn.
    const dyingHere = zone === 'oracles' ? [] : dying.filter((d) => d.p === p && d.zone === zone && !all.includes(d.id));
    const display = [...laidOut];
    for (const d of [...dyingHere].sort((a, b) => a.at - b.at)) display.splice(Math.min(d.at, display.length), 0, d.id);
    const plain = (id: string, size: { width: number; height: number }) => (
      <Pressable ref={(v) => registerDropTarget(id, v)} accessibilityLabel={state.defs[state.cards[id].defId].name} onPress={() => pressCard(id)} onLongPress={() => inspect(id)} delayLongPress={LONG_PRESS_MS}>
        <CardToken state={state} id={id} sideColor={side(p)} highlight={active.has(id)} picked={picked.includes(id)} dim={targeting && !active.has(id)} usableGear={[]} {...size} />
      </Pressable>
    );
    const grid = (
      <FitGrid
        layoutKey={key(zone, p)}
        items={[...ids, ...dyingHere.map((d) => d.id), ...guests]}
        // A hand card's target under your finger rises too, so its corner brackets go over the neighbours.
        raised={(id) => id === dropHover || dyingGear.some((g) => g.carrier === id) || dyingHere.some((d) => d.id === id)}
        lifted={fanOn ? { item: (id) => id === menuCard || !!members.get(id)?.includes(menuCard!), onClose: () => openMenu(null) } : null}
        keyOf={(id) => id}
        slotOf={(id) => (guests.includes(id) ? display.length + guests.indexOf(id) : Math.max(0, display.indexOf(id)))}
        maxCardWidth={CONFIG.ui.maxCardWidth[zone]}
        emptyLabel={empty}
        renderItem={(id, size) => {
          if (guests.includes(id)) return plain(id, size);
          // A destroyed card is drawn as it was (the state before) in the very same tree as when it was alive, so
          // nothing re-mounts (its picture would blink for a frame); its fire is drawn over it (`CardBurn`).
          const dead = dyingHere.find((d) => d.id === id);
          const st = dead ? dead.prev : state;
          const live = !dead;
          const burning = live ? dyingGear.filter((g) => g.carrier === id) : [];
          const card = (
            <Pressable
              ref={(v) => {
                if (live) registerDropTarget(id, v);
              }}
              disabled={!live}
              accessibilityLabel={st.defs[st.cards[id].defId].name}
              onPress={() => pressCard(actOn.get(id) ?? id)}
              onLongPress={() => inspect(id)}
              delayLongPress={LONG_PRESS_MS}
            >
              <CardToken
                state={st}
                id={id}
                sideColor={side(p)}
                // The card you're holding is hidden in its row (it's drawn over the board instead).
                // While a hand card is held, `active` is its targets: the gem still means "has an ability to use".
                highlight={live && (id === menuCard || selectedHand ? (usesOf(id) ?? 0) > 0 : active.has(id)) && drag?.id !== id}
                uses={live ? usesOf(id) : undefined}
                ready={live && drag?.id !== id && (left?.own.get(id) ?? 0) > 0}
                picked={live && picked.includes(id)}
                assigned={live && state.phase === 'assignment' && seenAssigned(id) && drag?.id !== id}
                hovered={live && dropHover === id}
                // A held hand card's valid targets show its corners dimmed; the one under your finger, bright (and it grows).
                target={live && !!selectedHand && active.has(id)}
                // The held hand card's color (green equipment, blue summon) for the target corners.
                hoverColor={selectedHand && state.cards[selectedHand] ? typeColor(state.defs[state.cards[selectedHand].defId]) : undefined}
                usableGear={!live || state.pending || selectedHand || showing ? [] : usableGear(state, me, id)}
                dim={live && targeting && !active.has(id)}
                count={count.get(id)}
                members={members.get(id)}
                {...size}
              />
            </Pressable>
          );
          return (
            <>
              <Animated.View style={[{ flex: 1, opacity: drag?.id === id ? 0 : 1 }, dead && ghostStyle(dead.fx, size.width, size.height)]}>
                <Grab enabled={live && mine && canDrag} handlers={grabHandlers(id, zone as 'pantheon' | 'battle', ids)}>
                  {card}
                </Grab>
                {/* Gear destroyed off this card lifts out of it and burns over it. */}
                {burning.map((g) => (
                  <GearBurn key={g.id} prev={g.prev} id={g.id} go={!showing} onDone={() => setDyingGear((all) => all.filter((x) => x.id !== g.id))} {...size} />
                ))}
              </Animated.View>
              {dead && <CardBurn prev={dead.prev} id={id} fx={dead.fx} go={!showing} onDone={() => setDying((all) => all.filter((d) => d.id !== id))} {...size} />}
            </>
          );
        }}
      />
    );
    if (backRow.length === 0) return grid;
    const back = <TiredRow key="tired" ids={rowOf('pantheon', backRow)} render={plain} />;
    // Far edge: the bottom of your half, the top of theirs.
    return <View style={styles.withBack}>{p === me ? [<View key="grid" style={styles.grow}>{grid}</View>, back] : [back, <View key="grid" style={styles.grow}>{grid}</View>]}</View>;
  };

  // The oracle reveal being played out: each pile flips (and resolves its events) on its own schedule.
  // While another show step plays first (a deploy, say), the cards it will reveal stay face-down: the
  // game state already has them face-up, and showing them would blink before the flip.
  const revealOf = (p: PlayerId, i: number) => {
    if (!nextReveal || nextReveal.plan.player !== p) return undefined;
    const plan = nextReveal.plan.oracles.find((o) => o.oracle === i);
    return plan ? { step: nextReveal.id, plan, delay: nextReveal.startDelay, waiting: nextReveal !== show } : undefined;
  };

  const oracles = (p: PlayerId) => (
    <FitGrid
      layoutKey={key('oracles', p)}
      items={state.players[p].oracles.map((o, i) => ({ o, i }))}
      keyOf={({ i }) => String(i)}
      maxCardWidth={CONFIG.ui.maxCardWidth.oracles}
      emptyLabel="No oracles left"
      minSlots={CONFIG.setup.oracleCount}
      renderItem={({ o, i }: { o: Oracle; i: number }, size) => {
        const top = o.revealed ? o.cards[0] : undefined;
        const held = !!top && drag?.id === top;
        const pile = (
          <Pressable
            ref={(v) => {
              if (top) registerDropTarget(top, v);
            }}
            accessibilityLabel={top ? state.defs[state.cards[top].defId].name : `Oracle ${i + 1}`}
            onPress={() => pressOracle(p, i, o)}
            onLongPress={() => o.revealed && o.cards[0] && inspect(o.cards[0])}
            delayLongPress={LONG_PRESS_MS}
          >
            <OraclePile
              state={state}
              oracle={o}
              sideColor={side(p)}
              reveal={revealOf(p, i)}
              highlight={!held && ((p === me && !showing && !!oracleAction(state, me, i)) || (!!o.cards[0] && options.has(o.cards[0])))}
              dim={held || (targeting && !(o.cards[0] && options.has(o.cards[0])))}
              opponent={p !== me}
              {...size}
            />
          </Pressable>
        );
        // Your face-up oracle card can be dragged up to discard it (when the rules allow it now). The wrapper is
        // always there, only switched on and off: adding or removing it would rebuild the oracle, which then
        // misses its card leaving (the flight to the field, the burn of a discard).
        const discardable = p === me && !!top && canDiscard(top);
        return (
          <Grab enabled={canDrag && discardable} handlers={grabHandlers(top ?? '', 'oracles', top ? [top] : [])}>
            {pile}
          </Grab>
        );
      }}
    />
  );

  // The pantheon zone: the Power offer's coins, the who-starts choice, or the cards in play.
  const pantheonZone = (p: PlayerId): ReactNode => {
    if (show?.kind === 'offers' || state.phase === 'offer') {
      // Power offer: your coins at the bottom, the opponent's hidden pick at the top (revealed once both picked).
      const reveal = show?.kind === 'offers' ? show : undefined;
      // The coins wait for the opening deal and the banner, so nothing interrupts them.
      return !reveal && !bannerPlayed ? null : <OfferSide p={p} reveal={reveal} />;
    }
    // Who starts: each side shows its pantheon card; the chooser taps the side that plays first.
    if (state.phase === 'chooseFirst') return <StartSide p={p} />;
    return cards('pantheon', p, state.players[p].pantheon, 'No cards in play');
  };
  const zone = (z: SceneId, p: PlayerId): ReactNode =>
    z === 'oracles' ? oracles(p) : z === 'pantheon' ? pantheonZone(p) : cards('battle', p, state.players[p].battlefield, 'No fighters', battleResources(state, p));

  let middle: ReactNode = <PhaseLine />;
  if (scene === 'battle') {
    const last = showing ? null : state.lastBattle;
    const lastText = !last ? null : last.winner === null ? 'last: tie' : last.winner === me ? `last: won ${last.margin}` : `last: lost ${last.margin}`;
    // Same line as every scene (so it never jumps); the army totals sit at its ends.
    middle = (
      <PhaseLine
        left={
          // Stacked on the line: their total above it, yours below, "vs" on the line itself.
          <View style={styles.versus}>
            <Text style={[styles.total, styles.above, { color: COLORS.opponent }]}>{armyAttack(state, opp)}</Text>
            <Text style={styles.vs}>vs</Text>
            <Text style={[styles.total, styles.below, { color: COLORS.me }]}>{armyAttack(state, me)}</Text>
          </View>
        }
        right={
          <View style={styles.side}>
            {lastText && <Text style={styles.last} numberOfLines={1}>{lastText}</Text>}
            {!showing && state.battleMode && (
              <Text style={[styles.last, styles.rule]} numberOfLines={1}>
                {state.defs[state.cards[state.battleMode.card].defId].name}
              </Text>
            )}
          </View>
        }
      />
    );
  }

  // The board is one column: opponent's oracles, pantheon, battlefield, then yours in the mirror order.
  // Each half shows one zone and scrolls to the next, both halves together, the middle line staying put.
  return (
    <View
      ref={root}
      style={styles.scene}
      onLayout={(e) => {
        setSceneBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
        // Where the board is on screen, so a unit fan's dim covers only what's around it (`fanHole`).
        root.current?.measureInWindow((x, y, w, h) => useFanHole.setState({ scene: { x, y, w, h } }));
      }}
    >
      <ZoneStrip name="top" order={OPP_ORDER} current={scene} render={(z) => zone(z, opp)} above={fanSide === opp} acting={toAct.includes(opp)} />
      {/* The middle line, with the PASSED chip on the passer's side of it. */}
      <View style={styles.middle}>
        {middle}
        <PassedChip />
      </View>
      <ZoneStrip name="bottom" order={MY_ORDER} current={scene} render={(z) => zone(z, me)} above={fanSide === me} acting={toAct.includes(me)} />
      {/* A unit fan is open: the board dims itself, and the half with the character rises over this dim, dimming all
          but the character in it (so the real card stays bright: no copy, no hole; the fan dims around the board). */}
      {fanOn && <Pressable style={styles.fanDim} onPress={() => openMenu(null)} accessibilityLabel="Close" />}
      {/* Embers and the battle clash, over the cards (Skia). */}
      <BoardFx />
      {/* The card you're holding, drawn over both halves so it can go up to the enemy's. */}
      {drag && state.cards[drag.id] && (
        <>
          {sendsUp(drag) && (
            <View pointerEvents="none" style={[styles.assignZone, { height: sceneBox.h / 2 }, drag.zone === 'oracles' && styles.discardZone, drag.assign && (drag.zone === 'oracles' ? styles.discardZoneOn : styles.assignZoneOn)]}>
              <Text style={styles.assignText}>
                {drag.zone === 'oracles'
                  ? drag.assign
                    ? 'Let go to discard it'
                    : 'Drag up here to discard it (once a turn)'
                  : drag.assign
                    ? 'Let go to send it to battle'
                    : 'Drag up here to send it to battle'}
              </Text>
            </View>
          )}
          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', left: drag.rect.x, top: drag.rect.y, width: drag.rect.width, height: drag.rect.height, zIndex: 30, transform: [...lift.getTranslateTransform(), { scale: liftScale }] }}
          >
            {/* Marked as on the board: its gem, gold frame and gear chips go with it. */}
            <CardToken
              state={state}
              id={drag.id}
              sideColor={COLORS.me}
              assigned={drag.assign && drag.zone !== 'oracles'}
              dim={drag.assign && drag.zone === 'oracles'}
              highlight={drag.zone !== 'oracles' && active.has(drag.id)}
              uses={drag.zone !== 'oracles' ? usesOf(drag.id) : undefined}
              ready={drag.zone !== 'oracles' && (left?.own.get(drag.id) ?? 0) > 0}
              usableGear={drag.zone !== 'oracles' && !showing ? usableGear(state, me, drag.id) : []}
              lifted={!drag.landing}
              width={drag.rect.width}
              height={drag.rect.height}
            />
          </Animated.View>
        </>
      )}
    </View>
  );
}

/**
 * A crowded pantheon's tired characters, small, in one row at the far edge of the half. They overlap when there are
 * more than fit, so the row never grows; tap one to use it, hold to read it.
 */
function TiredRow({ ids, render }: { ids: string[]; render: (id: string, size: { width: number; height: number }) => ReactNode }) {
  const [width, setWidth] = useState(0);
  const w = CONFIG.ui.tiredRowCardWidth;
  const h = Math.round(w * CONFIG.ui.cardAspect);
  const gap = CONFIG.ui.gridGap;
  // Side by side while they fit, then each one steps over the last by just enough.
  const step = ids.length <= 1 ? 0 : Math.min(w + gap, (width - w) / (ids.length - 1));
  const span = w + step * (ids.length - 1);
  return (
    <View style={[styles.tiredRow, { height: h }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <View style={{ width: span, height: h }}>
          {ids.map((id, i) => (
            <View key={id} style={{ position: 'absolute', left: i * step, top: 0, width: w, height: h }}>
              {render(id, { width: w, height: h })}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * A player who just passed: a PASSED chip in their color stamps onto the right end of the middle line, on their side
 * (above it for the opponent, below for you). It goes when someone acts or the phase ends (`passedPlayer()`).
 */
function PassedChip() {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const showing = useGame((s) => s.show.length > 0);
  const passer = showing ? null : passedPlayer(state);
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (passer === null) return;
    t.setValue(0);
    const anim = Animated.timing(t, { toValue: 1, duration: CONFIG.ui.passedStampMs, easing: Easing.out(Easing.back(1.6)), useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [passer, t]);
  if (passer === null) return null;
  const mine = passer === me;
  const color = mine ? COLORS.me : COLORS.opponent;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.passed,
        mine ? { top: '50%', marginTop: CONFIG.ui.passedChipGap } : { bottom: '50%', marginBottom: CONFIG.ui.passedChipGap },
        { borderColor: color, opacity: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }] },
      ]}
    >
      <Text style={[styles.passedText, { color }]}>PASSED</Text>
    </Animated.View>
  );
}

/** Top to bottom in each half: the opponent's zones run toward the middle line, yours away from it. */
const OPP_ORDER: SceneId[] = ['oracles', 'pantheon', 'battle'];
const MY_ORDER: SceneId[] = ['battle', 'pantheon', 'oracles'];

/**
 * One half of the board: its three zones stacked in board order, showing one. When the scene changes it
 * scrolls there (up or down, whichever way the zone lies). Zones out of view stay mounted, so their cards
 * keep their pictures and animations, and can't be tapped.
 */
function ZoneStrip({ name, order, current, render, above, acting }: { name: 'top' | 'bottom'; order: SceneId[]; current: SceneId; render: (z: SceneId) => ReactNode; above?: boolean; acting?: boolean }) {
  const [height, setHeight] = useState(0);
  const at = order.indexOf(current);
  const [pos] = useState(() => new Animated.Value(at));
  useEffect(() => {
    const anim = Animated.timing(pos, { toValue: at, duration: CONFIG.ui.sceneScrollMs, easing: Easing.inOut(Easing.cubic), useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [at, pos]);
  return (
    // Effects of cards in this half (embers) stay inside it.
    <View ref={(v) => setClip(name, v)} collapsable={false} style={[styles.strip, above && styles.lifted]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <ClipContext.Provider value={name}>
      {height > 0 && (
        <Animated.View
          style={{
            height: height * order.length,
            transform: [
              { translateX: shakeX(shakes[name]) },
              { translateY: pos.interpolate({ inputRange: [0, order.length - 1], outputRange: [0, -height * (order.length - 1)] }) },
            ],
          }}
        >
          {order.map((z, i) => (
            <View key={z} style={[styles.half, { height }]} pointerEvents={i === at ? 'auto' : 'none'}>
              {render(z)}
            </View>
          ))}
        </Animated.View>
      )}
      </ClipContext.Provider>
      {/* Whose move it is: a soft white glow around the inside of their half (the user's idea, 2026-12-11). */}
      <ActingGlow on={!!acting} />
    </View>
  );
}

/** The soft white glow inside the half of the player who has to act now; fades in and out. */
function ActingGlow({ on }: { on: boolean }) {
  const [fade] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const anim = Animated.timing(fade, { toValue: on ? 1 : 0, duration: CONFIG.ui.actingGlowMs, useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [on, fade]);
  const { actingGlowBlur: blur, actingGlowSpread: spread, actingGlowAlpha: alpha } = CONFIG.ui;
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity: fade, boxShadow: `inset 0px 0px ${blur}px ${spread}px rgba(255,255,255,${alpha})` }]}
    />
  );
}

const native = Platform.OS !== 'web';
const COIN = 58;

/**
 * One side of the POWER offer. Yours: a coin for each amount you can offer; tap one. The opponent's
 * stays face-down ("?") until both have picked, then flips over.
 */
function OfferSide({ p, reveal }: { p: PlayerId; reveal?: Extract<ShowStep, { kind: 'offers' }> }) {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch } = useGame.getState();
  const mine = p === me;
  const picked = reveal ? reveal.offers[p] : state.offers[p];
  const color = mine ? COLORS.me : COLORS.opponent;
  const { offerMin, offerMax } = CONFIG.setup;
  // Once both are shown, the higher offer glows: that player chooses who starts.
  const higher = reveal && reveal.offers[p] > reveal.offers[other(p)];

  let coins: ReactNode;
  let note: string;
  if (mine && picked === null) {
    coins = Array.from({ length: offerMax - offerMin + 1 }, (_, i) => offerMin + i).map((n) => (
      <Pressable key={n} onPress={() => dispatch({ type: 'offer', player: me, amount: n })} accessibilityLabel={`Offer ${n}`}>
        <Coin value={n} glow />
      </Pressable>
    ));
    note = 'Goes to your opponent’s reserve. The higher offer chooses who starts.';
  } else if (mine) {
    coins = <Coin value={picked} glow={higher} />;
    note = reveal ? `You offered ${picked}` : 'Waiting for the opponent…';
  } else if (reveal) {
    coins = <FlipCoin value={picked ?? 0} glow={higher} />;
    note = `Opponent offered ${picked}`;
  } else {
    coins = <Coin value={null} faint={picked === null} />;
    note = picked === null ? 'Opponent is choosing…' : 'Opponent has picked';
  }

  const label = <Text style={[styles.startLabel, { color }]}>{mine ? 'Your offer' : 'Opponent’s offer'}</Text>;
  return (
    <View style={styles.start}>
      {!mine && label}
      <View style={styles.coins}>{coins}</View>
      <Text style={styles.offerNote}>{note}</Text>
      {mine && label}
    </View>
  );
}

/** A round POWER coin; face-down shows "?". */
function Coin({ value, glow, faint }: { value: number | null; glow?: boolean; faint?: boolean }) {
  return (
    <View style={faint && { opacity: 0.4 }}>
      <View style={[styles.coin, value === null && styles.coinBack, glow && styles.coinUsable]}>
        <Text style={[styles.coinText, value === null && styles.coinBackText]}>{value ?? '?'}</Text>
      </View>
    </View>
  );
}

/** The opponent's coin turning over to show its offer. */
function FlipCoin({ value, glow }: { value: number; glow?: boolean }) {
  const [flip] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(CONFIG.ui.offerPauseMs),
      Animated.timing(flip, { toValue: 1, duration: CONFIG.ui.offerFlipMs, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [flip]);
  const scaleX = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] });
  return (
    <View style={{ width: COIN, height: COIN }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] }), transform: [{ scaleX }] }]}>
        <Coin value={null} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] }), transform: [{ scaleX }] }]}>
        <Coin value={value} glow={glow} />
      </Animated.View>
    </View>
  );
}

/** One side of the who-starts choice: that player's pantheon card and offer. The chooser taps a side to make it play first. */
function StartSide({ p }: { p: PlayerId }) {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch } = useGame.getState();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const mine = state.chooser === me;
  const def = state.defs[state.players[p].pantheonCard];
  const offer = state.offers[p];
  const caption = 26;
  const cardW = Math.floor(Math.min(size.w * 0.5, (size.h - caption) / CONFIG.ui.cardAspect, CONFIG.ui.startCardMaxWidth));
  const label = `${p === me ? 'You' : 'Opponent'} · offered ${offer ?? '?'}`;
  return (
    <View style={styles.start} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {cardW > 0 && (
        <Pressable
          disabled={!mine}
          onPress={() => dispatch({ type: 'chooseFirst', player: me, goFirst: p === me })}
          accessibilityLabel={`${p === me ? 'You play' : 'Opponent plays'} first`}
          style={styles.startCard}
        >
          {p !== me && <Text style={[styles.startLabel, { color: COLORS.opponent }]}>{label}</Text>}
          <CardFace def={def} width={cardW} glow={mine} />
          {p === me && <Text style={[styles.startLabel, { color: COLORS.me }]}>{label}</Text>}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  assignZone: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 29, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 10, borderBottomWidth: 2, borderColor: 'transparent', backgroundColor: 'rgba(255,74,58,0.06)' },
  assignZoneOn: { borderColor: COLORS.battle, backgroundColor: 'rgba(255,74,58,0.16)' },
  discardZone: { backgroundColor: 'rgba(0,0,0,0.25)' },
  discardZoneOn: { borderColor: COLORS.muted, backgroundColor: 'rgba(0,0,0,0.5)' },
  assignText: { color: COLORS.text, fontSize: 13, fontWeight: 'bold', backgroundColor: 'rgba(20,17,28,0.9)', paddingHorizontal: 10, paddingVertical: 4 },
  start: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  startCard: { alignItems: 'center', gap: 6 },
  startLabel: { fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  coins: { flexDirection: 'row', gap: 14, marginVertical: 12 },
  // The higher offer: a white ring (still, same size), not a glow.
  coinUsable: { borderWidth: 2, borderColor: COLORS.glow },
  coin: { width: COIN, height: COIN, borderRadius: COIN / 2, backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#000', boxShadow: '0px 2px 5px rgba(0,0,0,0.8)' },
  coinText: { color: COLORS.bg, fontSize: 26, fontWeight: 'bold' },
  coinBack: { backgroundColor: COLORS.cardBack, borderWidth: 2, borderColor: COLORS.gold },
  coinBackText: { color: COLORS.gold },
  offerNote: { color: COLORS.muted, fontSize: 12, textAlign: 'center', paddingHorizontal: 24 },
  scene: { flex: 1 },
  strip: { flex: 1, overflow: 'hidden' },
  lifted: { zIndex: 41 },
  fanDim: { ...StyleSheet.absoluteFill, zIndex: 40, backgroundColor: COLORS.dim },
  half: { padding: 10 },
  versus: { alignItems: 'center', minWidth: 28 },
  total: { position: 'absolute', fontSize: 14, fontWeight: 'bold', lineHeight: 15 },
  above: { bottom: '100%', marginBottom: -2 },
  below: { top: '100%', marginTop: -2 },
  vs: { color: COLORS.muted, fontSize: 10, lineHeight: 12 },
  side: { maxWidth: 110, alignItems: 'flex-end' },
  rule: { color: COLORS.gold },
  middle: { zIndex: 6 },
  withBack: { flex: 1, alignSelf: 'stretch' },
  grow: { flex: 1 },
  tiredRow: { alignSelf: 'stretch', alignItems: 'center', marginHorizontal: 12, marginVertical: 2 },
  passed: { position: 'absolute', right: 10, borderWidth: 1.5, borderRadius: 3, paddingHorizontal: 6, paddingVertical: 1, backgroundColor: 'rgba(14,11,20,0.88)' },
  passedText: { fontSize: 10, fontWeight: 'bold', letterSpacing: 1.5 },
  last: { color: COLORS.muted, fontSize: 10 },
});
