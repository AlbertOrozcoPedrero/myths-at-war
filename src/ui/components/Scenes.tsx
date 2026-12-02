import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { armyAttack, other, type GameState, type Oracle, type PlayerId } from '../../engine';
import type { SceneId } from '../scenes';
import { COLORS } from '../theme';
import { CardToken } from './CardToken';
import { FitGrid } from './FitGrid';
import { OraclePile } from './OraclePile';

interface Props {
  state: GameState;
  me: PlayerId;
  scene: SceneId;
}

/** One full-screen scene: opponent on top, you on the bottom. */
export function Scene({ state, me, scene }: Props) {
  const opp = other(me);
  const max = CONFIG.ui.maxCardWidth[scene];
  const side = (p: PlayerId) => (p === me ? COLORS.me : COLORS.opponent);

  const key = (p: PlayerId) => `${scene}-${p === me ? 'me' : 'opp'}`;
  const cards = (p: PlayerId, ids: string[], empty: string) => (
    <FitGrid
      layoutKey={key(p)}
      items={ids}
      keyOf={(id) => id}
      maxCardWidth={max}
      emptyLabel={empty}
      renderItem={(id, size) => <CardToken state={state} id={id} sideColor={side(p)} {...size} />}
    />
  );
  const oracles = (p: PlayerId) => (
    <FitGrid
      layoutKey={key(p)}
      items={state.players[p].oracles.map((o, i) => ({ o, i }))}
      keyOf={({ i }) => String(i)}
      maxCardWidth={max}
      emptyLabel="No oracles left"
      renderItem={({ o }: { o: Oracle }, size) => <OraclePile state={state} oracle={o} sideColor={side(p)} {...size} />}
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
  last: { color: COLORS.muted, fontSize: 11, width: '100%', textAlign: 'center' },
});
