import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import { useGame } from '../../store/gameStore';
import { measureTargets, type Rect } from '../dropTargets';
import { useFanHole, type HoleBox } from '../fanHole';
import { actionLabel, cardActions, cardButtons, gearOptions, isMultiPick, usableGear, usesLeft } from '../interactions';
import { COLORS, PIXEL_BORDER } from '../theme';
import { CardFace } from './CardFace';
import { PixelButton } from './PixelButton';

const native = Platform.OS !== 'web';
const LONG_PRESS_MS = 300;

/**
 * Tapping a character (the user's design, 2026-12-08): the board dims and its equipment and summons fan out above
 * it as cards (below it for a card near the top), the usable ones glowing; its own buttons (Meditate, its ability,
 * View card) sit next to it. Tap a piece to pick it: it rises and the buttons become its own (Use, greyed when it
 * can't be used now; View card opens the carousel on it). Long-press a piece to read it. Tap outside to close.
 * Replaces the old popover for characters; the carousel itself opens with a long press on the character.
 */
export function UnitFan({ id }: { id: string }) {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch, openMenu, inspect, togglePick } = useGame.getState();
  const root = useRef<HostInstance>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [open] = useState(() => new Animated.Value(0));

  useEffect(() => {
    measureTargets([id]).then((m) => setRect(m.get(id) ?? null));
  }, [id]);
  const ready = !!box && !!rect;
  useEffect(() => {
    if (!ready) return;
    const anim = Animated.timing(open, { toValue: 1, duration: CONFIG.ui.unitFanInMs, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [ready, open]);

  // The board dims itself and lifts the real character over its dim (see `fanHole`); this dim covers only what's
  // around the board. A character not on the board (none today) gets the whole dim.
  const scene = useFanHole((h) => h.scene);
  const onBoard = !!state.cards[id] && (state.players[state.cards[id].owner].pantheon.includes(id) || state.players[state.cards[id].owner].battlefield.includes(id));
  const hole = box && scene && onBoard ? { x: Math.round(scene.x - box.x), y: Math.round(scene.y - box.y), w: Math.round(scene.w), h: Math.round(scene.h) } : null;

  const card = state.cards[id];
  const close = () => openMenu(null);
  const layer = (
    <View
      ref={root}
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        root.current?.measureInWindow((x, y) => setBox({ x, y, w, h }));
      }}
    >
      {/* The dim leaves the board open: the board dims itself and lifts the real character over its dim. */}
      {box && hole ? (
        holeAround(hole, box).map((r, i) => (
          <Pressable key={i} style={[styles.scrim, { left: r.x, top: r.y, width: r.w, height: r.h, right: undefined, bottom: undefined }]} onPress={close} accessibilityLabel="Close" />
        ))
      ) : (
        <Pressable style={[styles.scrim, !box && { opacity: 0 }]} onPress={close} accessibilityLabel="Close" />
      )}
    </View>
  );
  if (!card || !box || !rect) return <View pointerEvents="box-none" style={styles.layer}>{layer}</View>;

  const u = CONFIG.ui;
  const actions = state.pending ? [] : cardActions(state, me, id);
  const usable = state.pending ? [] : usableGear(state, me, id);
  // Choosing a target: the pieces you may pick glow, and tapping one picks it.
  const choosable = state.pending ? gearOptions(state, me, id) : [];
  const pickPiece = (g: string) => {
    close();
    if (isMultiPick(state)) togglePick(g);
    else dispatch({ type: 'choose', player: me, cards: [g] });
  };
  // The character, where it is on the board (in this layer's coordinates).
  const r = { x: rect.x - box.x, y: rect.y - box.y, w: rect.width, h: rect.height };
  const cx = r.x + r.w / 2;

  // The fan: pieces side by side, overlapping only as much as the screen needs.
  const gear = card.attachments;
  const n = gear.length;
  const pw = Math.round(Math.max(u.unitFanCardMin, Math.min(u.unitFanCardMax, r.w * u.unitFanCardShare)));
  const ph = Math.round(pw * u.cardAspect);
  const margin = 12;
  const step = n > 1 ? Math.min(pw * 1.08, (box.w - margin * 2 - pw) / (n - 1)) : 0;
  const total = pw + step * (n - 1);
  const left = Math.max(margin, Math.min(box.w - margin - total, cx - total / 2));
  const above = r.y - ph - 20 > 0;
  const fanTop = above ? r.y - ph - 16 : r.y + r.h + 16;
  const mid = (n - 1) / 2;
  const uses_ = usesLeft(state, me);
  const arc = Math.min(u.unitFanArcMax, u.unitFanArcPerCard * n);
  const tilt = Math.min(u.unitFanTiltMax, u.unitFanTiltPerCard * n);

  // Two columns of buttons (the user's design): the character's always under it, and a picked piece's beside the
  // piece. Every button the card has shows, greyed when it can't be used now (`cardButtons`: never hidden). Short
  // labels (the full text is in the card's spotlight).
  const pg = picked && gear.includes(picked) ? picked : null;
  const buttonsOf = (cardId: string) =>
    cardButtons(state, me, cardId, actions.filter((a) => 'card' in a && a.card === cardId)).map((b) => {
      const a = b.action;
      return {
        label: b.kind === 'meditate' ? 'Meditate' : b.kind === 'use' ? (b.useNo ? `Use ${b.useNo}` : 'Use') : a ? actionLabel(a, state).split(' · ')[0] : '',
        primary: !!a,
        disabled: !a,
        onPress: () => {
          if (!a) return;
          close();
          dispatch(a);
        },
      };
    });
  const btnH = 32;
  const gap = 6;
  const rowW = u.unitFanButtonW; // one width whatever the labels say (Use / Meditate), so the column never jumps
  const heightOf = (count: number) => (count + 1) * btnH + count * gap;
  const unitButtons = state.pending
    ? state.pending.options?.includes(id)
      ? [{ label: 'Choose', primary: true, disabled: false, onPress: () => pickPiece(id) }]
      : []
    : buttonsOf(id);
  // The character's column: right under the card when there's room, else on its other side.
  const rowH = heightOf(unitButtons.length);
  const room = (y: number) => y >= 8 && y + rowH <= box.h - 8;
  const under = r.y + r.h + 8;
  const rowTop = above ? (room(under) ? under : fanTop - rowH - 10) : room(r.y - rowH - 8) ? r.y - rowH - 8 : Math.min(box.h - rowH - 8, fanTop + ph + 12);
  const rowLeft = Math.max(8, Math.min(box.w - 8 - rowW, cx - rowW / 2));
  // The picked piece's column: to its right, or its left when there's no room.
  const pi = pg ? gear.indexOf(pg) : -1;
  const pieceButtons = pg ? buttonsOf(pg) : [];
  const pieceH = heightOf(pieceButtons.length);
  const px = left + pi * step;
  const pieceLeft = px + pw + 8 + rowW <= box.w - 8 ? px + pw + 8 : Math.max(8, px - rowW - 8);
  const pt = n > 1 ? (pi - mid) / Math.max(mid, 1) : 0;
  const pieceTop = Math.max(8, Math.min(box.h - 8 - pieceH, fanTop + pt * pt * ph * arc * (above ? 1 : -1)));
  const column = (list: typeof unitButtons, x: number, y: number, h: number, page: number) => (
    <View style={[styles.row, { left: x, top: y, width: rowW, height: h }]}>
      {list.map((b) => (
        <PixelButton key={b.label} label={b.label} primary={b.primary} disabled={b.disabled} onPress={b.onPress} small style={{ width: rowW, height: btnH, justifyContent: 'center', paddingHorizontal: 0 }} />
      ))}
      <Pressable onPress={() => inspect(id, page)} accessibilityLabel="View card" style={({ pressed }) => [styles.lens, { width: rowW, height: btnH }, pressed && { backgroundColor: COLORS.border }]}>
        <Magnifier size={btnH * 0.5} />
      </Pressable>
    </View>
  );

  return (
    <View pointerEvents="box-none" style={styles.layer}>
      {layer}
      {/* Over the hole: invisible, it only catches the character's taps (back to its buttons) and long press (read it). */}
      <Pressable onPress={() => setPicked(null)} onLongPress={() => inspect(id)} delayLongPress={LONG_PRESS_MS} accessibilityLabel={state.defs[card.defId].name} style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }} />
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: open }]}>
        {gear.map((g, i) => {
          const gd = state.defs[state.cards[g].defId];
          const t = n > 1 ? (i - mid) / Math.max(mid, 1) : 0;
          const x = left + i * step;
          // An arc that deepens and tilts more with more cards (a long fan looked flat; the user's call).
          const y = fanTop + t * t * ph * arc * (above ? 1 : -1);
          const on = pg === g;
          const go = (a: number, b: number) => open.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
          return (
            <Animated.View
              key={g}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: pw,
                height: ph,
                zIndex: on ? 50 : i,
                transform: [
                  { translateX: go(cx - pw / 2, x) },
                  { translateY: go(r.y + r.h / 2 - ph / 2, y) },
                  { rotate: `${t * tilt}deg` },
                  { scale: go(0.3, 1) },
                ],
              }}
            >
              <Pressable onPress={() => (choosable.includes(g) ? pickPiece(g) : setPicked(on ? null : g))} onLongPress={() => inspect(id, i + 1)} delayLongPress={LONG_PRESS_MS} accessibilityLabel={gd.name}>
                {/* A picked piece stays as it is; the rest of the fan darkens behind it (shaded, not see-through). */}
                <View style={state.cards[g].tired && { opacity: 0.55 }}>
                  <CardFace
                    def={gd}
                    width={pw}
                    glow={usable.includes(g)}
                    targetable={choosable.includes(g)}
                    uses={uses_.own.get(g)}
                    outline={usable.includes(g) ? COLORS.gold : undefined}
                    shade={(pg && !on) || (state.pending && !choosable.includes(g)) ? u.unitFanDimShade : 0}
                  />
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
        {column(unitButtons, rowLeft, rowTop, rowH, 0)}
        {pg && column(pieceButtons, pieceLeft, pieceTop, pieceH, pi + 1)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 10 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.dim },
  row: { position: 'absolute', alignItems: 'center', gap: 6, zIndex: 60 },
  lens: { ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panelHigh, alignItems: 'center', justifyContent: 'center' },
});

/** The four pieces of the dim around a hole (`h`, in the layer's coordinates) that leaves the character undimmed. */
function holeAround(h: HoleBox, box: { w: number; h: number }) {
  return [
    { x: 0, y: 0, w: box.w, h: Math.max(0, h.y) },
    { x: 0, y: h.y + h.h, w: box.w, h: Math.max(0, box.h - h.y - h.h) },
    { x: 0, y: h.y, w: Math.max(0, h.x), h: h.h },
    { x: h.x + h.w, y: h.y, w: Math.max(0, box.w - h.x - h.w), h: h.h },
  ];
}

/** A magnifying glass drawn with views (a ring and a handle), so it looks the same everywhere (no emoji). */
function Magnifier({ size }: { size: number }) {
  const ring = size * 0.72;
  const line = Math.max(2, Math.round(size / 7));
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: ring, height: ring, borderRadius: ring / 2, borderWidth: line, borderColor: COLORS.text }} />
      <View
        style={{
          position: 'absolute',
          width: line,
          height: size * 0.42,
          backgroundColor: COLORS.text,
          left: size * 0.74 - line / 2,
          top: size * 0.56,
          transform: [{ translateY: -size * 0.12 }, { rotate: '-45deg' }],
        }}
      />
    </View>
  );
}
