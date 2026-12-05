import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { currentId } from '../data/catalog';
import type { DeckList } from '../data/decks';

const renameIds = (cards: Record<string, number>) =>
  Object.fromEntries(Object.entries(cards).map(([id, n]) => [currentId(id), n]));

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
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // v2: some cards changed id (see RENAMED_IDS).
      migrate: (saved) => {
        const s = saved as { decks?: DeckList[] };
        return {
          decks: (s.decks ?? []).map((d) => ({ ...d, pantheon: currentId(d.pantheon), gods: renameIds(d.gods), design: renameIds(d.design) })),
        } as DeckStore;
      },
    },
  ),
);
