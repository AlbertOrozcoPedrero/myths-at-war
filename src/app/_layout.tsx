import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from '../ui/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.bg }, animation: 'fade' }}>
        {/* No swipe-back during a game: leave only with the ✕ button. */}
        <Stack.Screen name="game" options={{ gestureEnabled: false, fullScreenGestureEnabled: false }} />
      </Stack>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
