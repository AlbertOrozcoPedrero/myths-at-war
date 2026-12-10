import type { Deck } from '../engine';

export interface DeckList {
  id: string;
  name: string;
  /** Card id → number of copies. */
  pantheon: string;
  /** One line shown on the Play screen (prebuilt decks). */
  blurb?: string;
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
    blurb: 'Norse warriors with runes and heavy weapons.',
    pantheon: 'NT001', // ASGARD
    gods: {
      NC001: 1, // ODIN
      NC002: 1, // THOR
      NC004: 1, // TYR
      NC015: 1, // HEIMDALL
      NC006: 1, // BALDR
      NC016B: 1, // DVERGER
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
    blurb: 'Japanese kami and samurai with talismans.',
    pantheon: 'JT001', // TAKAMAGAHARA
    gods: {
      JC001: 1, // AMATERASU
      JC002: 1, // HACHIMAN
      JC003: 1, // AJI-SUKI-TAKA-HI-KONE
      JC004: 1, // AME-NO-MI-KURAMI
      JC005: 1, // AME-NO-OSHIDO-MIMI
      JC006: 1, // TAKAMI-MUSUBI
      JC014: 1, // SUSANOO
      JC016: 1, // HOUOU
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
  {
    id: 'greek-olympus',
    name: 'Olympus',
    blurb: 'Greek gods and heroes; Olympus powers up Greek characters.',
    pantheon: 'GT001', // OLYMPUS
    gods: {
      GC001: 1, // ZEUS
      GC002: 1, // POSEIDON
      GC005: 1, // APOLLO
      GC004: 1, // HADES
      GC006: 1, // ARES
      GC017: 1, // ULYSSES
      GC009: 1, // ATHENA
      GC010: 1, // HERA
      GC011: 2, // HERACLES
      GC012: 2, // THESEUS
      GC013: 1, // PYTHIA
      GC014: 1, // PERSEUS
      GR001: 1, // ORACLE OF DELPHI
      GR005: 1, // THE PARTHENON
      GR004: 1, // LABYRINTH OF CRETE
      GR002: 1, // MARKET OF THEBES
      GE003: 1, // PANATHENAEA
      GE001: 1, // THE PLAGUE OF ATHENS
    },
    design: {
      GQ001: 2, // PEGASUS
      GQ002: 2, // AMBROSIA
      GQ004: 2, // BOW OF ITHACA
      GQ008: 1, // THUNDERBOLT
      GQ009: 1, // TRIDENT
      GQ007: 1, // STAFF OF HERMES
      EQ008: 1, // CHARIOTEER
      GS001: 1, // CALLIOPE
      GS002: 1, // MELPOMENE
      GS003: 1, // CLIO
      GS004: 1, // THALIA
      GS005: 1, // EUTERPE
      GA004: 2, // THE TROJAN HORSE
      GA009: 2, // ACHILLES' HEEL
      GA010: 2, // ANDROMEDA'S RESCUE
      GA018: 2, // WAR TACTICS
      GA001: 1, // MEDUSA'S HEAD
      GA005: 1, // WALL OF ATHENS
      GA013: 1, // HEROIC BREATH
      GA016: 1, // THE MUSIC OF ORPHEUS
      GA011: 1, // CHARON
      GA006: 1, // MOLY ANTIDOTE
      GA003: 1, // THE SPHINX'S RIDDLE
    },
  },
  {
    id: 'aztec-tlalocan',
    name: 'Tlalocan',
    blurb: 'Aztec warriors and sacrifices; trade POWER for reserve.',
    pantheon: 'AT001', // TLALOCAN
    gods: {
      AC001: 1, // HUITZILOPOCHTLI
      AC002: 1, // COATLICUE
      AC003: 1, // CHALCHIUHTLICUE
      AC006: 1, // MICTLANTECUHTLI
      AC007: 1, // QUETZALCOATL
      AC008: 1, // TEZCATLIPOCA
      AC009: 2, // TLALOC
      AC010: 2, // OCELOTL
      AC012: 2, // UEMAN
      AC011: 1, // OLLIN
      AC005: 1, // CHICOMECOATL
      AR001: 1, // HUEY TEOCALLI
      AR002: 1, // PYRAMID OF THE MOON
      AR005: 1, // SACRIFICIAL ALTAR
      AR004: 1, // PALACE OF MOCTEZUMA
      AE001: 1, // TONALPOHUALLI
      AE002: 1, // TOZOZTONTLI
    },
    design: {
      AQ001: 2, // ATLATL
      AQ003: 2, // CHIMALLI
      AQ002: 1, // SACRIFICIAL DAGGER
      AQ004: 1, // HUITZAUHQUI
      AQ006: 1, // MACUAHUITL
      AQ005: 1, // CUATEPOZTLI
      AQ007: 1, // PULQUE
      AS001: 1, // GLADIATORIAL SACRIFICE
      AS002: 1, // TZOMPANTLIS
      AS003: 1, // HUITZILOPOCHTLI'S 100,000
      AS004: 1, // XIPE TOTEC DISGUISES
      AS005: 1, // PATHS OF TEHULI
      AA011: 2, // THE BLACK ANT
      AA006: 2, // DART
      AA004: 2, // WAR CHANTS
      AA013: 2, // WARRIOR'S RITUAL
      AA001: 2, // ACTIVE SACRIFICE
      AA003: 1, // OBSIDIAN HAWK
      AA005: 1, // TRIBUTES OF CONQUEST
      AA012: 1, // THE EAGLE AND THE CACTUS
      AA010: 1, // OCTLI TOAST
      AA002: 1, // THE THEFT OF FIRE
      AA009: 1, // MIST OF THE SMOKING MIRROR
    },
  },
  {
    id: 'egyptian-nut',
    name: 'Nut',
    blurb: 'Egyptian gods, plagues and pharaohs; reuse your rival\'s events.',
    pantheon: 'ET001', // NUT
    gods: {
      EC001: 1, // RA
      EC002: 1, // ISIS
      EC003: 1, // OSIRIS
      EC004: 1, // ANUBIS
      EC008: 1, // HORUS
      EC006: 1, // BASTET
      EC005: 1, // HATHOR
      EC011: 1, // SCORPION KING
      EC012: 1, // IMHOTEP
      EC015: 1, // CLEOPATRA
      EC016: 1, // TUTANKHAMUN
      EC017: 1, // NITOCRIS
      EC018: 1, // WEPWAWET
      EC013: 1, // MILO
      ER002: 1, // GIZA
      ER001: 1, // KOM OMBO
      ER004: 1, // KARNAK
      ER005: 1, // THEBES
      EE001: 1, // AKHET
      EE003: 1, // SHEMU
    },
    design: {
      EQ001: 2, // SCORPION KING'S MACE
      EQ006: 1, // EYE OF RA
      EQ007: 1, // BOOK OF THE DEAD
      EQ002: 1, // IMSETY
      EQ003: 1, // DUAMUTEF
      EQ004: 1, // HAPY
      EQ005: 1, // QEBEHSENUEF
      ES001: 1, // PLAGUE OF FROGS
      ES002: 1, // BLOOD IN THE NILE
      ES003: 1, // PLAGUE OF LOCUSTS
      ES005: 1, // THREE DAYS OF DARKNESS
      ES007: 1, // HAIL AND FIRE
      EA019: 2, // THE JUDGMENT OF OSIRIS
      EA011: 2, // DEATH BLOW
      EA008: 2, // ANKH
      EA001: 2, // MUMMIFICATION
      EA004: 1, // GAZE OF KHAFRE
      EA005: 1, // EYE OF THE SUN
      EA006: 1, // THE SEVEN SCORPIONS
      EA012: 1, // DEIFICATION
      EA014: 1, // FLOODING OF THE NILE
      EA020: 1, // THE RISE OF AMUN
      EA009: 1, // THE MUMMY'S CURSE
      EA003: 1, // BEGINNINGS OF MEDICINE
      EA007: 1, // DATES FOR THE GODS
    },
  },
  {
    id: 'cthulhu-rlyeh',
    name: 'R\'lyeh',
    blurb: 'Great Old Ones and Mad Cultists from the deep.',
    pantheon: 'CT001', // R'LYEH
    gods: {
      CC001: 1, // CTHULHU
      CC009: 1, // NIGHTGAUNT
      CC005: 1, // YOG-SOTHOTH
      CC011: 1, // HASTUR
      CC012: 1, // ITHAQUA
      CC006: 1, // DUNWICH HORROR
      CC007: 1, // WILBUR
      CC008: 2, // DAGON
      CC010: 2, // BYAKHEE
      CC014: 1, // OLAUS WORMIUS
      CC013: 1, // CHTHONIAN
      CC017: 1, // KEZIAH MASON
      CR001: 1, // CARCOSA
      CR002: 1, // CELAENO
      CR005: 1, // MISKATONIC
      CR004: 1, // PLATEAU OF LENG
      CE003: 1, // THE TRAIL
      CE004: 1, // GREAT OLD ONE INVASION
    },
    design: {
      CQ001: 1, // NECRONOMICON
      CQ002: 2, // BOOK OF EIBON
      CQ003: 1, // CULTES DES GOULES
      CQ004: 1, // CHARIOT OF NODENS
      CQ006: 2, // MASK
      CS001: 1, // ELDER SIGN
      CS002: 1, // YELLOW SIGN
      CS003: 1, // CRYSTAL OF LENG
      CS005: 1, // SHINING TRAPEZOHEDRON
      CS006: 1, // ALHAZRED'S LAMP
      CA014: 2, // NYAR KNOCKS AT YOUR DOOR
      CA005: 2, // DESTRUCTION
      CA006: 2, // LEGIONS OF THE TOMB
      CA017: 2, // TENTACLES IN THE SHADOW
      CA015: 2, // RATS
      CA009: 1, // GATHERED SHADOWS
      CA018: 1, // THE AWAKENING
      CA020: 1, // THE CATS OF ULTHAR
      CA022: 1, // THE HAUNTER OF THE DARK
      CA023: 1, // THE HOUND
      CA002: 1, // AT THE MOUNTAINS OF MADNESS
      CA004: 1, // POLARIS
      CA012: 1, // MI-GO
    },
  },
  {
    id: 'demons-underworld',
    name: 'Underworld',
    blurb: 'Demons from every mythology, each 2 POWER cheaper.',
    pantheon: 'XT002', // UNDERWORLD
    gods: {
      NC007: 1, // YMIR
      NC017: 1, // HELA
      NC013B: 1, // SURTUR
      JC007B: 1, // O-TENGU
      JC008: 1, // YAMA-UBA
      JC009: 2, // KARASU TENGU
      GC004: 1, // HADES
      GC005: 1, // APOLLO
      AC006: 1, // MICTLANTECUHTLI
      AC008: 1, // TEZCATLIPOCA
      AC009: 2, // TLALOC
      EC004: 1, // ANUBIS
      EC003: 1, // OSIRIS
      EC009: 1, // SETH
      XR001: 1, // COLOSSEUM
      XR002: 1, // WESTMINSTER
      AR005: 1, // SACRIFICIAL ALTAR
      GR003: 1, // PHLEGETHON
    },
    design: {
      NQ001: 2, // AXE
      AQ002: 2, // SACRIFICIAL DAGGER
      EQ001: 1, // SCORPION KING'S MACE
      JQ003: 1, // SILVER SPEAR
      GQ002: 1, // AMBROSIA
      AQ003: 1, // CHIMALLI
      NQ006: 1, // NORSE ARMOR
      NA014: 2, // ANNIHILATION
      UA003: 2, // PAIN AND LIFE
      NA015: 2, // WILDFIRE
      HA008: 1, // YONI
      MA010: 1, // ABODE OF APSU
      GA011: 2, // CHARON
      EA001: 1, // MUMMIFICATION
      EA009: 1, // THE MUMMY'S CURSE
      AA001: 2, // ACTIVE SACRIFICE
      AA011: 1, // THE BLACK ANT
      CA011: 2, // INFERNAL POSSESSION
      CA021: 1, // THE CRYPT
      NA010: 2, // LAST BREATH
      NA007: 1, // FIRESTORM
    },
  },
];
