import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DeckList } from '../data/decks';

interface DeckStore {
  /** Decks the player built, newest first. Saved on the phone. */
  decks: DeckList[];
  /** Adds the deck, or replaces the saved deck with the same id. */
  save: (deck: DeckList) => void;
  remove: (id: string) => void;
}

/** A fresh id for a saved deck. */
export const newDeckId = () => `my-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export const useDecks = create<DeckStore>()(
  persist(
    (set) => ({
      decks: [],
      save: (deck) =>
        set((s) => ({
          decks: s.decks.some((d) => d.id === deck.id) ? s.decks.map((d) => (d.id === deck.id ? deck : d)) : [deck, ...s.decks],
        })),
      remove: (id) => set((s) => ({ decks: s.decks.filter((d) => d.id !== id) })),
    }),
    {
      name: 'myths-decks',
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      // v3 (2026-12-11): cards got permanent internal ids (see docs/game-mechanics.md, Card ids); decks saved with the old
      // catalog codes are dropped (the user's call).
      migrate: () => ({ decks: [] }) as unknown as DeckStore,
    },
  ),
);
