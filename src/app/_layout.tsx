import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform } from 'react-native';
import { COLORS } from '../ui/theme';

// Web version: no zoom (below), and a long press shouldn't select text or open the browser's menu (it's a game, not a page).
// Text boxes stay editable and selectable, and so does text marked `selectable` (the room code, to copy it).
// Pictures can't be dragged out either: the browser's own image drag would cancel dragging a card.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    input, textarea { -webkit-user-select: text; user-select: text; -webkit-touch-callout: default; }
    img { -webkit-user-drag: none; user-drag: none; }
    html, body { touch-action: pan-x pan-y; }
  `;
  document.head.appendChild(style);
  // No zooming (the user, 2026-12-11): not when tapping a text box (phones zoom in on small text boxes) and not by
  // pinching. Phones that ignore "user-scalable=no" (iPhones) are stopped by the touch-action above (only scrolling)
  // and by cancelling Safari's own pinch gesture.
  let viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!viewport) {
    viewport = document.createElement('meta');
    viewport.name = 'viewport';
    document.head.appendChild(viewport);
  }
  viewport.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
  for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });
  // A pinch in browsers without gesture events, and ctrl + wheel (a trackpad pinch on a computer).
  document.addEventListener('touchmove', (e) => e.touches.length > 1 && e.preventDefault(), { passive: false });
  document.addEventListener('wheel', (e) => e.ctrlKey && e.preventDefault(), { passive: false });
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
