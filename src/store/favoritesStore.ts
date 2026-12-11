import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface FavoritesStore {
  /** Card definition ids the player starred. */
  ids: string[];
  toggle: (id: string) => void;
}

/** The player's favorite cards (starred in the collection or the deck builder), saved on the phone. */
export const useFavorites = create<FavoritesStore>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id] })),
    }),
    {
      name: 'myths-favorites',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // v2 (2026-12-11): cards got permanent internal ids; favorites saved with the old catalog codes are dropped.
      migrate: () => ({ ids: [] }) as unknown as FavoritesStore,
    },
  ),
);
