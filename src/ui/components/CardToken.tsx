import { lastSeen, markSeen } from '../lastSeen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import { controllerOf, gearBonus, ownAttack, ownMaxPower, type GameState } from '../../engine';
import { heldNumbers, useGame } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { textOn, typeColor } from '../cardStyle';
import { COLORS, MYTHOLOGY_COLORS } from '../theme';
import { CardFace, chipFont } from './CardFace';
import { NumberBadge } from './NumberBadge';
import { BattleMark } from './BattleMark';
import { PowerFloats } from './PowerFloats';
import { burst } from '../fx/registry';

interface Props {
  state: GameState;
  id: string;
  width: number;
  height: number;
  /** Side color: who owns it (shown only when it fights for the other side). */
  sideColor: string;
  /** Something can be done with it right now. */
  highlight?: boolean;
  /** Abilities you can still use on it (and its equipment): the gem shows the number. */
  uses?: number;
  /** It has an ability of its own still to use: its frame turns gold (like a usable chip's ring). */
  ready?: boolean;
  /** Picked for a choice of several cards. */
  picked?: boolean;
  /** Chosen to go to battle: big crossed swords over its art (`BattleMark`), still. */
  assigned?: boolean;
  /** A hand card held over it would land here: it grows (no glow; its gem and frame stay, the user's call 2026-12-09). */
  hovered?: boolean;
  /** A valid target for the held hand card: its corners show dimmed (bright when hovered). */
  target?: boolean;
  /** The color of the target corners (the held card's type color). */
  hoverColor?: string;
  /** Equipment on it whose ability you can use now: its chip (equipment or summons) pulses. */
  usableGear?: string[];
  /** Faded: you're picking a target and this card isn't one. */
  dim?: boolean;
  /** Held in the air (being moved): it casts a shadow on the board. */
  lifted?: boolean;
  /** Stands for this many identical cards (a crowded pantheon): a second card peeks out behind and a ×N tag shows. */
  count?: number;
  /** The cards of its stack (when `count` > 1), so their numbers are remembered for when one leaves it. */
  members?: string[];
}

/**
 * A card on the board: full art with live STRENGTH and POWER in the corners, always full size.
 * A character's equipment shows as up to two chips on its right edge: one for its equipment, one for its summons,
 * each with how many when more than one. Tap the card to fan its unit out (`UnitFan`), long-press to read it.
 */
export function CardToken({ state, id, width, height, highlight, uses, ready, picked, assigned, hovered, target, hoverColor, usableGear = [], dim, lifted, count = 1, sideColor, members }: Props) {
  const c = state.cards[id];
  const def = state.defs[c.defId];
  const numberScale = CONFIG.ui.boardNumberScale[useSettings((st) => st.numberSize)];
  // While you choose targets, the ones you may pick show the crosshair instead of the gem; the gem shows abilities
  // left on both players' cards, whoever is acting.
  const aimed = !!highlight && !!state.pending?.options;
  // A card a play is about to change keeps its old numbers until the play's beam reaches it (see PlayShow).
  const held = useGame((s) => heldNumbers(s, id));
  const power = held?.power ?? c.power;
  // Its own numbers (printed + effects); what its equipment and summons add shows on a blank card behind it.
  const live = def.kind === 'character' ? { attack: held?.attack ?? ownAttack(state, id), power, maxPower: ownMaxPower(state, id) } : undefined;
  const gear = live ? gearBonus(state, id) : undefined;
  const showGear = !!gear && (gear.attack !== 0 || gear.maxPower !== 0);
  const { cardAspect } = CONFIG.ui;

  // The character always gets its full size; its equipment shows as small badges on its bottom edge.
  const cardH = Math.min(height, width * cardAspect);
  const cardW = Math.floor(cardH / cardAspect);
  const font = chipFont(cardW);
  // One chip for its equipment and one for its summons (only those it has).
  const isSummon = (g: string) => {
    const gd = state.defs[state.cards[g].defId];
    return gd.kind === 'equipment' && !!gd.summon;
  };
  const chips = [false, true]
    .map((summon) => ({ summon, pieces: c.attachments.filter((g) => isSummon(g) === summon) }))
    .filter((k) => k.pieces.length > 0);
  const gearSize = Math.round(font * 1.7);

  // Meditating (it tires and gains POWER at once): an effect around the card on the board's effects canvas.
  const box = useRef<HostInstance>(null);
  // A card that just left its stack starts from its numbers while it was in it (`lastSeen`), so its change still shows.
  const was = useRef(lastSeen(id) ?? { tired: c.tired, power: c.power });
  useEffect(() => {
    for (const m of members ?? [id])
      markSeen(m, { tired: state.cards[m].tired, power: state.cards[m].power, ...(live && { attack: ownAttack(state, m), maxPower: ownMaxPower(state, m) }) });
  });
  useEffect(() => {
    const before = was.current;
    was.current = { tired: c.tired, power: c.power };
    if (before.tired || !c.tired || c.power <= before.power) return;
    box.current?.measureInWindow((x, y, w, h) => w > 0 && burst({ kind: 'meditate', x, y, width: w, height: h, color: MYTHOLOGY_COLORS[def.mythology], scale: CONFIG.ui.tiredScale, tilt: CONFIG.ui.tiredTiltDeg }));
  }, [c.tired, c.power, def.mythology]);

  const { tiredTiltDeg, tiredScale, dimOpacity } = CONFIG.ui;
  // A tired card leans left (and shrinks a little so the lean still fits its spot) and darkens. It's
  // drawn at the smaller size rather than scaled down: on iPhones a picture shrunk by a transform is
  // drawn from a blurrier copy of itself (expo-image's trilinear filtering) and looks pixelated.
  const tired = c.tired;
  const tiredStyle = tired ? { transform: [{ rotate: `${tiredTiltDeg}deg` }] } : null;
  const faceW = tired ? Math.round(cardW * tiredScale) : cardW;
  // Being hovered (grow) glides in and out.
  const [grow] = useState(() => new Animated.Value(hovered ? 1 : 0));
  useEffect(() => {
    const anim = Animated.spring(grow, { toValue: hovered ? 1 : 0, speed: 30, bounciness: 8, useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [hovered, grow]);
  const motion = {
    transform: [
      { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, CONFIG.ui.dropHoverScale] }) },
    ],
  };
  return (
    <View style={[{ width, height, alignItems: 'center', justifyContent: 'flex-end' }, dim && !hovered && { opacity: dimOpacity }]}>
      <Animated.View ref={box} collapsable={false} style={[{ width: cardW, height: cardH }, motion, hovered && { zIndex: 2 }]}>
        {/* A held hand card's targets: four corner brackets around each, like a target sight, in the held card's color;
            dimmed on every valid target, bright on the one under your finger (which also grows). The user's pick,
            2026-12-09. They lean with a tired card. */}
        {(hovered || target) && (
          <View pointerEvents="none" style={[styles.sight, { width: cardW, height: cardH, opacity: hovered ? 1 : CONFIG.ui.targetCornerIdle }, tiredStyle]}>
            <TargetCorners width={faceW} height={faceW * cardAspect} color={hoverColor ?? COLORS.gold} />
          </View>
        )}
        {/* The equipment's sum: a blank card behind, sticking out above (the user's design, 2026-12-11). */}
        {showGear && gear && <GearCard width={faceW} cardH={cardH} cardW={cardW} gear={gear} numberScale={numberScale} tiredStyle={tiredStyle} />}
        {count > 1 && <View pointerEvents="none" style={[styles.behind, { width: faceW, height: Math.round(faceW * cardAspect), borderColor: sideColor }, tiredStyle]} />}
        <View style={[styles.face, { width: cardW, height: cardH }, tiredStyle]}>
          <View style={lifted && { borderRadius: 3, boxShadow: CONFIG.ui.heldShadow }}>
            <CardFace
              def={def}
              width={faceW}
              live={live}
              glow={(aimed ? (uses ?? 0) > 0 : !!highlight || (uses ?? 0) > 0) && !picked && !assigned}
              targetable={aimed && !picked}
              uses={uses}
              outline={ready && !picked && !assigned ? COLORS.gold : undefined}
              numberScale={numberScale}
              orbColor={MYTHOLOGY_COLORS[state.players[controllerOf(state, id)].mythology]}
              orbUpright={tired ? tiredTiltDeg : undefined}
            />
          </View>
          {/* Going to battle: big crossed swords over the art, in its mythology's color. */}
          {assigned && (
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.battle]}>
              <BattleMark size={faceW * CONFIG.ui.battleMarkShare} color={MYTHOLOGY_COLORS[def.mythology]} line={COLORS.bg} />
            </View>
          )}
        </View>
        {count > 1 && (
          <View pointerEvents="none" style={[styles.count, { top: cardH * 0.42, paddingHorizontal: Math.max(3, font * 0.3), borderColor: sideColor }]}>
            <Text style={[styles.countText, { fontSize: Math.max(9, font * 0.95) }]}>×{count}</Text>
          </View>
        )}
        {/* POWER, STRENGTH and MAX POWER gained or lost float up from their badges (outside the tilt, so they rise straight). */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: cardW, height: cardH, zIndex: 30 }}>
          <PowerFloats cardId={id} power={power} from={lastSeen(id)?.power} width={cardW} height={cardH} />
          {live && (
            <>
              <PowerFloats stat="attack" cardId={id} power={live.attack} from={lastSeen(id)?.attack} width={cardW} height={cardH} />
              <PowerFloats stat="maxPower" cardId={id} power={live.maxPower} from={lastSeen(id)?.maxPower} width={cardW} height={cardH} />
            </>
          )}
        </View>
        {/* Equipment: a chip for its equipment and one for its summons down the right edge, half off the card (so a
            row below can't cover them), with how many when more than one; a gold ring when one of them can be used
            now, dimmed when they're all tired. They lean with a tired card, staying on its edge (the user's call). */}
        {chips.length > 0 && (
          <View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: cardW, height: cardH, zIndex: 32 }, tiredStyle]}>
          {/* Anchored at the bottom (a single chip sits where the lower one of two would), equipment above summons. */}
          <View pointerEvents="none" style={[styles.gearCol, { right: (cardW - faceW) / 2 - gearSize / 2, bottom: (cardH - faceW * cardAspect) / 2 + faceW * cardAspect * CONFIG.ui.gearChipsBottom, gap: Math.max(2, font * CONFIG.ui.gearChipsGap) }]}>
            {chips.map(({ summon, pieces }, _, all) => {
              const counted = pieces.length > 1;
              // Chips with a count take the wider one's width; a chip without one stays small (the user's call).
              const align = counted && all.every((c) => c.pieces.length > 1) ? 'stretch' : 'flex-end';
              const color = typeColor(state.defs[state.cards[pieces[0]].defId]); // summons blue, other equipment green
              const usable = pieces.some((g) => usableGear.includes(g));
              return (
                <View key={String(summon)} style={[{ minWidth: gearSize, height: gearSize, alignSelf: align }, pieces.every((g) => state.cards[g].tired) && { opacity: 0.5 }]}>
                  <View style={[styles.gear, { minWidth: gearSize, height: gearSize, borderRadius: gearSize / 2, backgroundColor: color, paddingHorizontal: counted ? font * 0.3 : 0 }, usable && styles.gearUsable]}>
                    {/* "2 · ✦": the count set apart from the icon, so it reads at a glance. */}
                    {counted && <Text style={[styles.gearText, { fontSize: font * 0.9, color: textOn(color) }]}>{`${pieces.length} · `}</Text>}
                    {summon && <StarIcon size={font * 0.85} color={textOn(color)} />}
                    {!summon && <CardIcon size={font * 0.8} color={textOn(color)} />}
                  </View>
                </View>
              );
            })}
          </View>
          </View>
        )}
        {picked && (
          <View style={[styles.picked, { top: cardH / 2 - font, width: font * 2, height: font * 2, borderRadius: font, left: cardW / 2 - font }]}>
            <Text style={[styles.pickedText, { fontSize: font * 1.2 }]}>✓</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '');

/**
 * The blank card behind an equipped character: no art, just the sum of its equipment's and summons' STRENGTH (top
 * left) and MAX POWER (top right), green when they add, red when they take away; a corner with 0 stays empty.
 */
function GearCard({ width, cardW, cardH, gear, numberScale, tiredStyle }: { width: number; cardW: number; cardH: number; gear: { attack: number; maxPower: number }; numberScale: number; tiredStyle: object | null }) {
  const { cardAspect, gearCardPeek, gearCardShift, gearCardBadge, gearCardText, cardBadgeInset, boardNumberMaxShare } = CONFIG.ui;
  const h = Math.round(width * cardAspect);
  const normal = Math.round(chipFont(width) * 1.9);
  const size = Math.round(gearCardBadge * Math.max(normal, Math.min(normal * numberScale, width * boardNumberMaxShare)));
  const m = Math.max(1, Math.round(width * cardBadgeInset));
  const color = (n: number) => (n > 0 ? COLORS.gearUp : COLORS.gearDown);
  return (
    // Same box as the face (so it leans with a tired card), moved up and right; drawn first, so the face covers it.
    <View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: cardW, height: cardH, alignItems: 'center', justifyContent: 'center' }, tiredStyle]}>
      <View style={[styles.gearCard, { width, height: h, transform: [{ translateX: Math.round(width * gearCardShift) }, { translateY: -Math.round(h * gearCardPeek) }] }]}>
        {gear.attack !== 0 && <NumberBadge value={signed(gear.attack)} size={size} color={color(gear.attack)} textScale={gearCardText} style={{ top: m, left: m }} />}
        {gear.maxPower !== 0 && <NumberBadge value={signed(gear.maxPower)} size={size} color={color(gear.maxPower)} textScale={gearCardText} style={{ top: m, right: m }} />}
      </View>
    </View>
  );
}

/**
 * The equipment chip's icon: a small upright rounded rectangle, like a card (any equipment, not just weapons; the
 * user's pick, 2026-12-08), drawn with a view so it looks the same on every phone and stays readable when tiny.
 */
function CardIcon({ size, color }: { size: number; color: string }) {
  const h = Math.round(size);
  return <View style={{ width: Math.round(h / CONFIG.ui.cardAspect), height: h, borderRadius: Math.max(1, h * 0.18), backgroundColor: color }} />;
}

/**
 * The summons chip's icon: a four-pointed star, drawn with views (two thin diamonds crossed) so it sits exactly in
 * the middle of the chip; the ✦ glyph sat low and to the left, and differently on every font.
 */
function StarIcon({ size, color }: { size: number; color: string }) {
  const s = Math.round(size);
  const half = s / 2;
  const thin = s * 0.17;
  const diamond = (turn: boolean) => (
    <View style={{ position: 'absolute', left: 0, top: 0, width: s, height: s, alignItems: 'center', transform: turn ? [{ rotate: '90deg' }] : [] }}>
      <View style={{ width: 0, height: 0, borderLeftWidth: thin, borderRightWidth: thin, borderBottomWidth: half, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color }} />
      <View style={{ width: 0, height: 0, borderLeftWidth: thin, borderRightWidth: thin, borderTopWidth: half, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: color }} />
    </View>
  );
  return (
    <View style={{ width: s, height: s }}>
      {diamond(false)}
      {diamond(true)}
    </View>
  );
}

const native = Platform.OS !== 'web';

/** Four L-shaped brackets just outside a card's corners (a target sight). */
function TargetCorners({ width, height, color }: { width: number; height: number; color: string }) {
  const { targetCornerShare, targetCornerLine, targetCornerGap } = CONFIG.ui;
  const len = Math.max(8, Math.round(width * targetCornerShare));
  const t = targetCornerLine;
  const out = -(targetCornerGap + t);
  // Each bracket is drawn twice: a white one a pixel bigger all round, then the colored one on it (a white edge, so
  // it stands out on any card or background).
  const e = CONFIG.ui.targetCornerEdge;
  const corner = (v: 'top' | 'bottom', h: 'left' | 'right', edge: number, c: string) => ({
    position: 'absolute' as const,
    width: len + 2 * edge,
    height: len + 2 * edge,
    [v]: out - edge,
    [h]: out - edge,
    borderColor: c,
    [v === 'top' ? 'borderTopWidth' : 'borderBottomWidth']: t + 2 * edge,
    [h === 'left' ? 'borderLeftWidth' : 'borderRightWidth']: t + 2 * edge,
  });
  const spots = [['top', 'left'], ['top', 'right'], ['bottom', 'left'], ['bottom', 'right']] as const;
  return (
    <View style={{ width, height }}>
      {spots.map(([v, h]) => <View key={`e${v}${h}`} style={corner(v, h, e, COLORS.glow)} />)}
      {spots.map(([v, h]) => <View key={`c${v}${h}`} style={corner(v, h, 0, color)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  sight: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center', zIndex: 3 },
  face: { alignItems: 'center', justifyContent: 'center' },
  battle: { alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  picked: { position: 'absolute', backgroundColor: COLORS.glow, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 4px rgba(0,0,0,0.8)' },
  pickedText: { color: COLORS.bg, fontWeight: 'bold' },
  behind: { position: 'absolute', right: -3, bottom: 3, borderWidth: 1.5, borderRadius: 3, backgroundColor: '#1a1624' },
  count: { position: 'absolute', right: -5, zIndex: 31, borderWidth: 1.5, borderRadius: 3, backgroundColor: 'rgba(14,11,20,0.92)', paddingVertical: 0 },
  countText: { color: '#ffffff', fontWeight: 'bold' },
  // A usable piece: the chip's ring turns gold (same size), like a usable card's frame.
  gearUsable: { borderWidth: 2, borderColor: COLORS.gold },
  gearCol: { position: 'absolute', alignItems: 'stretch', zIndex: 32 },
  gear: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.5)', boxShadow: '0px 1px 3px rgba(0,0,0,0.8)' },
  gearText: { fontWeight: 'bold' },
  gearCard: { borderRadius: 3, borderWidth: 2, borderColor: '#e9dfc9', backgroundColor: '#3a3129', boxShadow: '0px 1px 4px rgba(0,0,0,0.7)' },
});
