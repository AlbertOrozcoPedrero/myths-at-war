import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { armyAttack, other, type Oracle, type PlayerId } from '../../engine';
import { useGame } from '../../store/gameStore';
import { activeCards, cardActions, choiceOptions, handTargets, isMultiPick, oracleAction } from '../interactions';
import type { SceneId } from '../scenes';
import { COLORS } from '../theme';
import { CardToken } from './CardToken';
import { FitGrid } from './FitGrid';
import { OraclePile } from './OraclePile';

const LONG_PRESS_MS = 300;

/** One full-screen scene: opponent on top, you on the bottom. */
export function Scene({ scene }: { scene: SceneId }) {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const selectedHand = useGame((s) => s.selectedHand);
  const { dispatch, openMenu, inspect, selectHand, togglePick } = useGame.getState();
  const picked = useGame((s) => s.picked);

  const opp = other(me);
  const max = CONFIG.ui.maxCardWidth[scene];
  const side = (p: PlayerId) => (p === me ? COLORS.me : COLORS.opponent);
  const active = activeCards(state, me, selectedHand);
  const options = choiceOptions(state, me);
  const pick = (id: string) => (isMultiPick(state) ? togglePick(id) : dispatch({ type: 'choose', player: me, cards: [id] }));
  const key = (p: PlayerId) => `${scene}-${p === me ? 'me' : 'opp'}`;

  const pressCard = (id: string) => {
    if (state.pending) {
      if (options.has(id)) pick(id);
      else inspect(id);
      return;
    }
    if (selectedHand) {
      if (handTargets(state, me, selectedHand).includes(id)) dispatch({ type: 'equip', player: me, card: selectedHand, target: id });
      else selectHand(null);
      return;
    }
    if (cardActions(state, me, id).length > 0) openMenu(id);
    else inspect(id);
  };

  const pressOracle = (p: PlayerId, i: number, o: Oracle) => {
    if (o.cards[0] && options.has(o.cards[0])) return pick(o.cards[0]); // face-down tops can be picked too (Kremlin, The Crypt)
    const action = p === me ? oracleAction(state, me, i) : null;
    if (action) dispatch(action);
    else if (o.revealed && o.cards[0]) inspect(o.cards[0]);
  };

  const cards = (p: PlayerId, ids: string[], empty: string) => (
    <FitGrid
      layoutKey={key(p)}
      items={ids}
      keyOf={(id) => id}
      maxCardWidth={max}
      emptyLabel={empty}
      renderItem={(id, size) => (
        <Pressable onPress={() => pressCard(id)} onLongPress={() => inspect(id)} delayLongPress={LONG_PRESS_MS}>
          <CardToken
            state={state}
            id={id}
            sideColor={side(p)}
            highlight={active.has(id)}
            picked={picked.includes(id)}
            assigned={state.phase === 'assignment' && state.assigned.includes(id)}
            {...size}
          />
        </Pressable>
      )}
    />
  );

  const oracles = (p: PlayerId) => (
    <FitGrid
      layoutKey={key(p)}
      items={state.players[p].oracles.map((o, i) => ({ o, i }))}
      keyOf={({ i }) => String(i)}
      maxCardWidth={max}
      emptyLabel="No oracles left"
      renderItem={({ o, i }: { o: Oracle; i: number }, size) => (
        <Pressable
          onPress={() => pressOracle(p, i, o)}
          onLongPress={() => o.revealed && o.cards[0] && inspect(o.cards[0])}
          delayLongPress={LONG_PRESS_MS}
        >
          <OraclePile state={state} oracle={o} sideColor={side(p)} highlight={(p === me && !!oracleAction(state, me, i)) || (!!o.cards[0] && options.has(o.cards[0]))} {...size} />
        </Pressable>
      )}
    />
  );

  let top: ReactNode;
  let bottom: ReactNode;
  let middle: ReactNode = <View style={styles.divider} />;

  switch (scene) {
    case 'oracles':
      top = oracles(opp);
      bottom = oracles(me);
      break;
    case 'pantheon':
      top = cards(opp, state.players[opp].pantheon, 'No cards in play');
      bottom = cards(me, state.players[me].pantheon, 'No cards in play');
      break;
    case 'battle': {
      top = cards(opp, state.players[opp].battlefield, 'No fighters');
      bottom = cards(me, state.players[me].battlefield, 'No fighters');
      const last = state.lastBattle;
      middle = (
        <View style={styles.versus}>
          <Text style={[styles.total, { color: COLORS.opponent }]}>{armyAttack(state, opp)}</Text>
          <Text style={styles.vs}>vs</Text>
          <Text style={[styles.total, { color: COLORS.me }]}>{armyAttack(state, me)}</Text>
          {/* Always rendered so the halves never change size. */}
          <Text style={styles.last}>
            {!last ? ' ' : last.winner === null ? 'last battle: tie' : last.winner === me ? `last battle: won by ${last.margin}` : `last battle: lost ${last.margin}`}
          </Text>
          {/* Always rendered so the halves never change size. */}
          <Text style={[styles.last, styles.rule]} numberOfLines={1}>
            {state.battleMode ? `battle rule: ${state.defs[state.cards[state.battleMode.card].defId].name}` : ' '}
          </Text>
        </View>
      );
      break;
    }
  }

  return (
    <View style={styles.scene}>
      <View style={styles.half}>{top}</View>
      {middle}
      <View style={styles.half}>{bottom}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1 },
  half: { flex: 1, padding: 10 },
  divider: { height: 2, backgroundColor: COLORS.border, marginHorizontal: 10 },
  versus: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 10, paddingVertical: 4, flexWrap: 'wrap' },
  total: { fontSize: 22, fontWeight: 'bold' },
  vs: { color: COLORS.muted, fontSize: 12 },
  rule: { color: COLORS.gold },
  last: { color: COLORS.muted, fontSize: 11, width: '100%', textAlign: 'center' },
});
