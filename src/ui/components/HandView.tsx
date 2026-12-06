import { useGame } from '../../store/gameStore';
import { actionLabel, canPlay, cardActions, handTargets, sceneOf } from '../interactions';
import { Spotlight, type SpotlightAction } from './Spotlight';

/**
 * A hand card tapped in the open hand, big in the spotlight with what you can do with it. The whole hand
 * is a carousel: swipe to the next card without closing. (Dragging a card onto the board does the same
 * as these buttons; see HandLayer.)
 */
export function HandView() {
  const spot = useGame((s) => s.handSpot);
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const order = useGame((s) => s.handOrder);
  const { openHand, spotHand, dispatch, selectHand, setView } = useGame.getState();
  const hand = state.players[me].hand;
  if (!spot || !state.cards[spot] || !hand.includes(spot)) return null;
  // Your order, the same as the open hand.
  const cards = [...order.filter((id) => hand.includes(id)), ...hand.filter((id) => !order.includes(id))];

  const actionsFor = (id: string): SpotlightAction[] => {
    const out: SpotlightAction[] = [];
    if (canPlay(state, me, id))
      for (const a of cardActions(state, me, id))
        out.push({
          // The card's text is right above, so the button just says what it does.
          label: a.type === 'playCard' ? 'Play' : actionLabel(a, state),
          primary: true,
          onPress: () => {
            openHand(false);
            dispatch(a);
          },
        });
    const targets = handTargets(state, me, id);
    if (targets.length > 0)
      out.push({
        label: 'Equip…',
        primary: true,
        onPress: () => {
          openHand(false);
          selectHand(id);
          setView(sceneOf(state, targets[0]) ?? 'pantheon');
        },
      });
    return out;
  };

  const page = (id: string) => ({ def: state.defs[state.cards[id].defId], actions: actionsFor(id) });
  return (
    <Spotlight
      def={page(cards[0]).def}
      actions={actionsFor(cards[0])}
      more={cards.slice(1).map(page)}
      startPage={cards.indexOf(spot)}
      onClose={() => spotHand(null)}
    />
  );
}
