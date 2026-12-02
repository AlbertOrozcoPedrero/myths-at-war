import type { Deck } from '../engine';

export interface DeckList {
  id: string;
  name: string;
  /** Card id → number of copies. */
  pantheon: string;
  gods: Record<string, number>;
  design: Record<string, number>;
}

/** Expands a deck list into the engine's Deck (one entry per copy). */
export function toDeck(list: DeckList): Deck {
  const expand = (counts: Record<string, number>) =>
    Object.entries(counts).flatMap(([id, n]) => Array.from({ length: n }, () => id));
  return { pantheon: list.pantheon, gods: expand(list.gods), design: expand(list.design) };
}

/** Starter decks. Each is legal by the deck-building rules (checked in tests). */
export const DEFAULT_DECKS: DeckList[] = [
  {
    id: 'norse-asgard',
    name: 'Asgard',
    pantheon: 'NT001', // ASGARD
    gods: {
      NC001: 1, // ODIN
      NC002: 1, // THOR
      NC004: 1, // TYR
      NC015: 1, // HEIMDALL
      NC006: 2, // BALDR
      NC005: 1, // EIR
      NC008: 1, // FRIGG
      NC009: 2, // SIGRUN
      NC011: 2, // HARALD
      NC012: 1, // GROA
      NC007: 1, // YMIR
      NR002: 1, // NORN
      NR005: 1, // ROKSTENEN
      NR003: 1, // SMITHY
      NR004: 1, // MONUMENT
      NE001: 1, // NORTHERN LIGHTS
      NE002: 1, // UP HELLY AA
    },
    design: {
      NQ001: 2, // AXE
      NQ002: 2, // TORCH
      NQ005: 1, // MJOLNIR
      NQ003: 1, // GUNGNIR
      NQ006: 2, // NORSE ARMOR
      NQ004: 1, // KINNEVY AMULET
      NQ007: 1, // SLEIPNIR
      NS001: 1, // LAGUZ
      NS002: 1, // EIS
      NS003: 1, // MANNAZ
      NS004: 1, // BERKANA
      NS005: 1, // FEHU
      NA004: 2, // RUNIC POWER
      NA009: 2, // ADRENALINE
      NA005: 2, // REINFORCE THE LINES
      NA003: 1, // LOST LUGGAGE
      NA001: 1, // THE FALL OF BALDR
      NA002: 2, // PREPARATION
      NA007: 2, // FIRESTORM
      NA010: 2, // LAST BREATH
      NA006: 1, // TIME LEAP
    },
  },
  {
    id: 'japanese-takamagahara',
    name: 'Takamagahara',
    pantheon: 'JT001', // TAKAMAGAHARA
    gods: {
      JC001: 1, // AMATERASU
      JC002: 1, // HACHIMAN
      JC003: 1, // AJI-SUKI-TAKA-HI-KONE
      JC004: 1, // AME-NO-MI-KURAMI
      JC005: 1, // AME-NO-OSHIDO-MIMI
      JC006: 1, // TAKAMI-MUSUBI
      JC014: 2, // SUSANOO
      JC009: 2, // KARASU TENGU
      JC012: 2, // NOBUNAKA
      JC017: 2, // MASAKADO
      JC013: 1, // MIDORI
      JC011: 1, // YASUTAKI
      JC018: 1, // KOITASHI
      JR002: 1, // SHITENNOJI TEMPLE
      JR004: 1, // TEA HOUSE
      JE003: 1, // HINAMATSURI
    },
    design: {
      JQ002: 2, // YOROI
      JQ003: 2, // SILVER SPEAR
      JQ004: 1, // YARI
      JQ005: 1, // TANABATA CLOAK
      JQ009: 1, // HACHIMAN'S KATANA
      JQ006: 1, // AIR TALISMAN
      JQ007: 1, // EARTH TALISMAN
      JQ008: 1, // FIRE TALISMAN
      JQ010: 1, // WATER TALISMAN
      JS001: 1, // KIRIN
      JS002: 1, // BAKE-KUJIRA
      JS004: 1, // AOSAGINOBI
      JA001: 2, // MIRACULOUS HEALING
      JA002: 2, // MITSUDOMOE
      JA004: 1, // WEAKENING MIST
      JA016: 2, // ENFORCED PEACE
      JA010: 2, // YARIJUTSU
      JA017: 2, // INSPIRATION
      JA012: 1, // SONG OF THE HEAVENS
      JA015: 1, // BUTTERFLY AND WARRIOR
      JA013: 1, // SUSANOO'S BLESSING
      JA005: 1, // OBSTACLES
      JA003: 1, // NAMAZU
    },
  },
];
