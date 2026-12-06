import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PanResponder, View } from 'react-native';
import { CONFIG } from '../../config';

export interface GrabHandlers {
  /** The finger moved far enough: the card is picked up. */
  grab: () => void;
  /** How far the finger has moved since it went down. */
  move: (dx: number, dy: number) => void;
  drop: (dx: number, dy: number) => void;
  cancel: () => void;
}

/**
 * Lets a board card be picked up by moving a finger on it (`boardDragSlop`). A still tap or a
 * long-press goes on to the card's own Pressable as before.
 */
export function Grab({ enabled, handlers, children }: { enabled: boolean; handlers: GrabHandlers; children: ReactNode }) {
  // The gesture reads the latest props (the board changes while a card is held).
  const live = useRef({ enabled, handlers });
  useEffect(() => {
    live.current = { enabled, handlers };
  });
  // The handlers only read the ref while a finger moves, never while drawing.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => live.current.enabled && Math.hypot(g.dx, g.dy) >= CONFIG.ui.boardDragSlop,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => live.current.handlers.grab(),
      onPanResponderMove: (_, g) => live.current.handlers.move(g.dx, g.dy),
      onPanResponderRelease: (_, g) => live.current.handlers.drop(g.dx, g.dy),
      onPanResponderTerminate: () => live.current.handlers.cancel(),
    }),
  );
  return (
    <View style={{ flex: 1 }} {...pan.panHandlers}>
      {children}
    </View>
  );
}
