import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform } from 'react-native';
import { COLORS } from '../ui/theme';

// Web version: a long press shouldn't select text or open the browser's menu (it's a game, not a page).
// Text boxes stay editable and selectable, and so does text marked `selectable` (the room code, to copy it).
// Pictures can't be dragged out either: the browser's own image drag would cancel dragging a card.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    input, textarea { -webkit-user-select: text; user-select: text; -webkit-touch-callout: default; }
    img { -webkit-user-drag: none; user-drag: none; }
  `;
  document.head.appendChild(style);
  document.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => {
    const el = e.target as HTMLElement | null;
    const selectable = !!el && (el.closest('input, textarea') !== null || getComputedStyle(el).userSelect === 'text');
    if (!selectable) e.preventDefault();
  });
}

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
