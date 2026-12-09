import { router } from 'expo-router';

/**
 * Leaves the game screen without piling up screens: back to the test list it was opened from, or back down to
 * the main menu at the bottom of the stack (closing every screen above it). Replacing the game with a new main
 * menu instead left the old one alive underneath, one more for every game.
 */
export function leaveGame(to: 'tests' | 'menu') {
  if (to === 'tests' && router.canGoBack()) router.back();
  else if (to === 'menu' && router.canDismiss()) router.dismissAll();
  else router.replace(to === 'tests' ? '/tests' : '/');
}
