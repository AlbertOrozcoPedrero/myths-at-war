import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** How ASSIGNMENT is played: taking turns (classic), or both at once and revealed together (fast). */
export type AssignMode = 'classic' | 'fast';

interface SettingsStore {
  assignMode: AssignMode;
  setAssignMode: (mode: AssignMode) => void;
}

/** Player settings, saved on the phone. */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      assignMode: 'classic',
      setAssignMode: (assignMode) => set({ assignMode }),
    }),
    { name: 'myths-settings', version: 1, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
