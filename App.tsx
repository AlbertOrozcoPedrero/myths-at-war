import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Board } from './src/ui/Board';

export default function App() {
  return (
    <SafeAreaProvider>
      <Board />
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
