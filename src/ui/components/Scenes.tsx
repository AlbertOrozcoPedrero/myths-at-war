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

  const cards = (p: PlayerId, ids: string[], empty: string) => (
    <FitGrid
      items={ids}
      keyOf={(id) => id}
      maxCardWidth={max}
      emptyLabel={empty}
      renderItem={(id, size) => <CardToken state={state} id={id} sideColor={side(p)} {...size} />}
    />
  );
  const oracles = (p: PlayerId) => (
    <FitGrid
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
  let labels: [string, string];

  switch (scene) {
    case 'oracles':
      top = oracles(opp);
      bottom = oracles(me);
      labels = ['Opponent oracles', 'Your oracles'];
      break;
    case 'pantheon':
      top = cards(opp, state.players[opp].pantheon, 'No cards in play');
      bottom = cards(me, state.players[me].pantheon, 'No cards in play');
      labels = ['Opponent pantheon', 'Your pantheon'];
      break;
    case 'battle': {
      top = cards(opp, state.players[opp].battlefield, 'No fighters');
      bottom = cards(me, state.players[me].battlefield, 'No fighters');
      labels = ['Opponent army', 'Your army'];
      const last = state.lastBattle;
      middle = (
        <View style={styles.versus}>
          <Text style={[styles.total, { color: COLORS.opponent }]}>{armyAttack(state, opp)}</Text>
          <Text style={styles.vs}>vs</Text>
          <Text style={[styles.total, { color: COLORS.me }]}>{armyAttack(state, me)}</Text>
          {last && (
            <Text style={styles.last}>
              last battle: {last.winner === null ? 'tie' : last.winner === me ? `you won by ${last.margin}` : `you lost ${last.margin}`}
            </Text>
          )}
        </View>
      );
      break;
    }
  }

  return (
    <View style={styles.scene}>
      <Half label={labels[0]} color={COLORS.opponent}>{top}</Half>
      {middle}
      <Half label={labels[1]} color={COLORS.me}>{bottom}</Half>
    </View>
  );
}

function Half({ label, color, children }: { label: string; color: string; children: ReactNode }) {
  return (
    <View style={styles.half}>
      <Text style={[styles.label, { color }]}>{label}</Text>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1 },
  half: { flex: 1, paddingHorizontal: 10, paddingBottom: 8 },
  label: { fontSize: 11, paddingVertical: 4 },
  content: { flex: 1 },
  divider: { height: 2, backgroundColor: COLORS.border, marginHorizontal: 10 },
  versus: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 10, paddingVertical: 4, flexWrap: 'wrap' },
  total: { fontSize: 22, fontWeight: 'bold' },
  vs: { color: COLORS.muted, fontSize: 12 },
  last: { color: COLORS.muted, fontSize: 11, width: '100%', textAlign: 'center' },
});
