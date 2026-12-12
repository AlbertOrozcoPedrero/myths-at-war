import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Which card text to show: the printed one, or the one written from the card's data (src/data/revisedText.ts). */
export type CardTextMode = 'legacy' | 'revised';
/** How ASSIGNMENT is played: taking turns (classic), or both at once and revealed together (fast). */
export type AssignMode = 'classic' | 'fast';
/** How big the numbers on board cards are (see `CONFIG.ui.boardNumberScale`). */
export type NumberSize = 'normal' | 'large' | 'larger' | 'huge';

interface SettingsStore {
  cardText: CardTextMode;
  setCardText: (mode: CardTextMode) => void;
  assignMode: AssignMode;
  setAssignMode: (mode: AssignMode) => void;
  numberSize: NumberSize;
  setNumberSize: (size: NumberSize) => void;
}

/** Player settings, saved on the phone. */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      cardText: 'revised',
      setCardText: (cardText) => set({ cardText }),
      assignMode: 'classic',
      setAssignMode: (assignMode) => set({ assignMode }),
      numberSize: 'large',
      setNumberSize: (numberSize) => set({ numberSize }),
    }),
    { name: 'myths-settings', version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
