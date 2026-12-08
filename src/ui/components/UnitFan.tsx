import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import { useGame } from '../../store/gameStore';
import { measureTargets, type Rect } from '../dropTargets';
import { actionLabel, cardActions, hasUseAbility, usableGear } from '../interactions';
import { COLORS, PIXEL_BORDER } from '../theme';
import { Glow } from '../fx/Glow';
import { CardFace } from './CardFace';
import { CardToken } from './CardToken';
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
  const { dispatch, openMenu, inspect } = useGame.getState();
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

  const card = state.cards[id];
  const close = () => openMenu(null);
  const layer = (
    <View
      ref={root}
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        root.current?.measureInWindow((x, y) => setBox({ x, y, w, h }));
      }}
    >
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Close" />
    </View>
  );
  if (!card || !box || !rect) return <View style={styles.layer}>{layer}</View>;

  const u = CONFIG.ui;
  const def = state.defs[card.defId];
  const mine = card.owner === me;
  const actions = state.pending ? [] : cardActions(state, me, id);
  const usable = state.pending ? [] : usableGear(state, me, id);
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

  // The buttons: the character's, or the picked piece's.
  const pg = picked && gear.includes(picked) ? picked : null;
  const shownDef = pg ? state.defs[state.cards[pg].defId] : def;
  const own = actions.filter((a) => 'card' in a && a.card === (pg ?? id));
  // Short labels, so the row fits right under the card (the full text is in the card's spotlight).
  const short = (a: (typeof own)[number]) =>
    a.type === 'useAbility' ? (own.filter((b) => b.type === 'useAbility').length > 1 ? `Use ${a.ability + 1}` : 'Use') : a.type === 'meditate' ? 'Meditate' : actionLabel(a, state).split(' · ')[0];
  const buttons: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }[] = own.map((a) => ({
    label: short(a),
    primary: true,
    onPress: () => {
      close();
      dispatch(a);
    },
  }));
  if (pg && own.length === 0 && mine && hasUseAbility(shownDef)) buttons.push({ label: 'Use', disabled: true, onPress: () => {} });
  const view = () => inspect(id, pg ? gear.indexOf(pg) + 1 : 0);
  // A short column (the user's call): the buttons, then a magnifying glass (View card), all one width. Right under
  // the card when there's room, else on the other side of the character (over it for a fan below, over the fan).
  const btnH = 32;
  const gap = 6;
  const rowW = Math.max(btnH * 1.6, ...buttons.map((b) => b.label.length * 7.5 + 26));
  const rowH = (buttons.length + 1) * btnH + buttons.length * gap;
  const room = (y: number) => y >= 8 && y + rowH <= box.h - 8;
  const under = r.y + r.h + 8;
  const rowTop = above ? (room(under) ? under : fanTop - rowH - 10) : room(r.y - rowH - 8) ? r.y - rowH - 8 : Math.min(box.h - rowH - 8, fanTop + ph + 12);
  const rowLeft = Math.max(8, Math.min(box.w - 8 - rowW, cx - rowW / 2));

  return (
    <View style={styles.layer}>
      {layer}
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: open }]}>
        {/* The character itself, drawn again over the dim (the one on the board stays where it is). */}
        <Pressable onPress={() => setPicked(null)} onLongPress={() => inspect(id)} delayLongPress={LONG_PRESS_MS} style={{ position: 'absolute', left: r.x, top: r.y }}>
          <CardToken state={state} id={id} width={r.w} height={r.h} sideColor={mine ? COLORS.me : COLORS.opponent} usableGear={usable} highlight={!pg && own.length > 0} />
        </Pressable>
        {gear.map((g, i) => {
          const gd = state.defs[state.cards[g].defId];
          const t = n > 1 ? (i - mid) / Math.max(mid, 1) : 0;
          const x = left + i * step;
          const y = fanTop + Math.abs(t) * ph * 0.06 * (above ? 1 : -1);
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
                  { translateY: go(r.y + r.h / 2 - ph / 2, y - (on ? ph * u.unitFanPickRise : 0)) },
                  { rotate: `${t * u.unitFanTiltDeg}deg` },
                  { scale: go(0.3, 1) },
                ],
              }}
            >
              <Pressable onPress={() => setPicked(on ? null : g)} onLongPress={() => inspect(id, i + 1)} delayLongPress={LONG_PRESS_MS} accessibilityLabel={gd.name}>
                {usable.includes(g) && <Glow kind="pulse" />}
                <View style={[on && styles.pickedRing, state.cards[g].tired && { opacity: 0.55 }]}>
                  <CardFace def={gd} width={pw} />
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
        <View style={[styles.row, { left: rowLeft, top: rowTop, width: rowW, height: rowH }]}>
          {buttons.map((b) => (
            <PixelButton key={b.label} label={b.label} primary={b.primary} disabled={b.disabled} onPress={b.onPress} small style={{ width: rowW, height: btnH, justifyContent: 'center', paddingHorizontal: 0 }} />
          ))}
          <Pressable onPress={view} accessibilityLabel="View card" style={({ pressed }) => [styles.lens, { width: rowW, height: btnH }, pressed && { backgroundColor: COLORS.border }]}>
            <Magnifier size={btnH * 0.5} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 10 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.62)' },
  row: { position: 'absolute', alignItems: 'center', gap: 6 },
  lens: { ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panelHigh, alignItems: 'center', justifyContent: 'center' },
  pickedRing: { borderWidth: 2, borderColor: COLORS.gold, borderRadius: 4, margin: -2 },
});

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
