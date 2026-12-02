import { useEffect } from 'react';
import { BackHandler } from 'react-native';
import { Board } from '../ui/Board';

export default function GameScreen() {
  // Android back gesture / button does nothing during a game; the ✕ button leaves.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);
  return <Board />;
}
