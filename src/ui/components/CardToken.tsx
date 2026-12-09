import { lastSeen, markSeen } from '../lastSeen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import { attackOf, maxPowerOf, type GameState } from '../../engine';
import { heldNumbers, useGame } from '../../store/gameStore';
import { textOn, typeColor } from '../cardStyle';
import { COLORS, GEAR_ICON_EQUIPMENT, GEAR_ICON_SUMMON, MYTHOLOGY_COLORS } from '../theme';
import { CardFace, chipFont } from './CardFace';
import { PowerFloats } from './PowerFloats';
import { PulseGlow } from './Pulse';
import { Glow } from '../fx/Glow';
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
  /** Picked for a choice of several cards. */
  picked?: boolean;
  /** Chosen to go to battle: it leans toward the enemy (`toward`: -1 up for yours, 1 down for theirs) and glows red. */
  assigned?: boolean;
  toward?: -1 | 1;
  /** A hand card held over it would land here: it grows and glows gold. */
  hovered?: boolean;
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
 * A card on the board: full art with live ATTACK and POWER in the corners, always full size.
 * A character's equipment shows as up to two chips on its right edge: one for its equipment, one for its summons,
 * each with how many when more than one. Tap the card to fan its unit out (`UnitFan`), long-press to read it.
 */
export function CardToken({ state, id, width, height, highlight, picked, assigned, toward = -1, hovered, usableGear = [], dim, lifted, count = 1, sideColor, members }: Props) {
  const c = state.cards[id];
  const def = state.defs[c.defId];
  // A card a play is about to change keeps its old numbers until the play's beam reaches it (see PlayShow).
  const held = useGame((s) => heldNumbers(s, id));
  const power = held?.power ?? c.power;
  const live = def.kind === 'character' ? { attack: held?.attack ?? attackOf(state, id), power, maxPower: maxPowerOf(state, id) } : undefined;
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
      markSeen(m, { tired: state.cards[m].tired, power: state.cards[m].power, ...(live && { attack: attackOf(state, m), maxPower: maxPowerOf(state, m) }) });
  });
  useEffect(() => {
    const before = was.current;
    was.current = { tired: c.tired, power: c.power };
    if (before.tired || !c.tired || c.power <= before.power) return;
    box.current?.measureInWindow((x, y, w, h) => w > 0 && burst({ kind: 'meditate', x, y, width: w, height: h, color: MYTHOLOGY_COLORS[def.mythology], scale: CONFIG.ui.tiredScale, tilt: CONFIG.ui.tiredTiltDeg }));
  }, [c.tired, c.power, def.mythology]);

  const { tiredTiltDeg, tiredScale, tiredShade, dimOpacity } = CONFIG.ui;
  // A tired card leans left (and shrinks a little so the lean still fits its spot) and darkens. It's
  // drawn at the smaller size rather than scaled down: on iPhones a picture shrunk by a transform is
  // drawn from a blurrier copy of itself (expo-image's trilinear filtering) and looks pixelated.
  const tired = c.tired;
  const tiredStyle = tired ? { transform: [{ rotate: `${tiredTiltDeg}deg` }] } : null;
  const faceW = tired ? Math.round(cardW * tiredScale) : cardW;
  // Going to battle (lean) and being hovered (grow) glide in and out.
  const [lean] = useState(() => new Animated.Value(assigned ? 1 : 0));
  const [grow] = useState(() => new Animated.Value(hovered ? 1 : 0));
  useEffect(() => {
    const anim = Animated.timing(lean, { toValue: assigned ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [assigned, lean]);
  useEffect(() => {
    const anim = Animated.spring(grow, { toValue: hovered ? 1 : 0, speed: 30, bounciness: 8, useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [hovered, grow]);
  const motion = {
    transform: [
      { translateY: lean.interpolate({ inputRange: [0, 1], outputRange: [0, toward * cardH * CONFIG.ui.assignedLift] }) },
      { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, CONFIG.ui.dropHoverScale] }) },
    ],
  };
  return (
    <View style={[{ width, height, alignItems: 'center', justifyContent: 'flex-end' }, dim && !hovered && { opacity: dimOpacity }]}>
      <Animated.View ref={box} collapsable={false} style={[{ width: cardW, height: cardH }, motion, hovered && { zIndex: 2 }]}>
        {/* One glow at a time, strongest first; it leans with a tired card. */}
        {(hovered || assigned || (highlight && !picked)) && (
          <Glow kind={hovered ? 'hover' : assigned ? 'battle' : 'pulse'} tilt={tired ? tiredTiltDeg : 0} scale={tired ? tiredScale : 1} />
        )}
        {count > 1 && <View pointerEvents="none" style={[styles.behind, { width: faceW, height: Math.round(faceW * cardAspect), borderColor: sideColor }, tiredStyle]} />}
        <View style={[styles.face, { width: cardW, height: cardH }, tiredStyle]}>
          <View style={lifted && { borderRadius: 3, boxShadow: CONFIG.ui.heldShadow }}>
            <CardFace def={def} width={faceW} live={live} shade={tired ? tiredShade : 0} />
          </View>
        </View>
        {count > 1 && (
          <View pointerEvents="none" style={[styles.count, { top: cardH * 0.42, paddingHorizontal: Math.max(3, font * 0.3), borderColor: sideColor }]}>
            <Text style={[styles.countText, { fontSize: Math.max(9, font * 0.95) }]}>×{count}</Text>
          </View>
        )}
        {/* POWER, ATTACK and MAX POWER gained or lost float up from their badges (outside the tilt, so they rise straight). */}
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
                <View key={String(summon)} style={[{ minWidth: gearSize, height: gearSize }, pieces.every((g) => state.cards[g].tired) && { opacity: 0.5 }]}>
                  {usable && <PulseGlow radius={gearSize} />}
                  <View style={[styles.gear, { minWidth: gearSize, height: gearSize, borderRadius: gearSize / 2, backgroundColor: color, paddingHorizontal: pieces.length > 1 ? font * 0.3 : 0 }]}>
                    <Text style={[styles.gearText, { fontSize: font * 0.9, color: textOn(color) }]}>
                      {pieces.length > 1 ? `${pieces.length}` : ''}
                      {summon ? GEAR_ICON_SUMMON : GEAR_ICON_EQUIPMENT}
                    </Text>
                  </View>
                </View>
              );
            })}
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

const native = Platform.OS !== 'web';

const styles = StyleSheet.create({
  face: { alignItems: 'center', justifyContent: 'center' },
  picked: { position: 'absolute', backgroundColor: COLORS.glow, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 4px rgba(0,0,0,0.8)' },
  pickedText: { color: COLORS.bg, fontWeight: 'bold' },
  behind: { position: 'absolute', right: -3, bottom: 3, borderWidth: 1.5, borderRadius: 3, backgroundColor: '#1a1624' },
  count: { position: 'absolute', right: -5, zIndex: 31, borderWidth: 1.5, borderRadius: 3, backgroundColor: 'rgba(14,11,20,0.92)', paddingVertical: 0 },
  countText: { color: '#ffffff', fontWeight: 'bold' },
  gearCol: { position: 'absolute', alignItems: 'flex-end', zIndex: 32 },
  gear: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.5)', boxShadow: '0px 1px 3px rgba(0,0,0,0.8)' },
  gearText: { fontWeight: 'bold' },
});
