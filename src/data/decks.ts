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
    pantheon: 'asgard', // ASGARD
    gods: {
      odin: 1, // ODIN
      thor: 1, // THOR
      tyr: 1, // TYR
      heimdall: 1, // HEIMDALL
      baldr: 1, // BALDR
      dverger: 1, // DVERGER
      eir: 1, // EIR
      frigg: 1, // FRIGG
      sigrun: 2, // SIGRUN
      harald: 2, // HARALD
      groa: 1, // GROA
      ymir: 1, // YMIR
      norn: 1, // NORN
      rokstenen: 1, // ROKSTENEN
      smithy: 1, // SMITHY
      monument: 1, // MONUMENT
      northern_lights: 1, // NORTHERN LIGHTS
      up_helly_aa: 1, // UP HELLY AA
    },
    design: {
      axe: 2, // AXE
      torch: 2, // TORCH
      mjolnir: 1, // MJOLNIR
      gungnir: 1, // GUNGNIR
      norse_armor: 2, // NORSE ARMOR
      kinnevy_amulet: 1, // KINNEVY AMULET
      sleipnir: 1, // SLEIPNIR
      laguz: 1, // LAGUZ
      eis: 1, // EIS
      mannaz: 1, // MANNAZ
      berkana: 1, // BERKANA
      fehu: 1, // FEHU
      runic_power: 2, // RUNIC POWER
      adrenaline: 2, // ADRENALINE
      reinforce_the_lines: 2, // REINFORCE THE LINES
      lost_luggage: 1, // LOST LUGGAGE
      the_fall_of_baldr: 1, // THE FALL OF BALDR
      preparation: 2, // PREPARATION
      firestorm: 2, // FIRESTORM
      last_breath: 2, // LAST BREATH
      time_leap: 1, // TIME LEAP
    },
  },
  {
    id: 'japanese-takamagahara',
    name: 'Takamagahara',
    blurb: 'Japanese kami and samurai with talismans.',
    pantheon: 'takamagahara', // TAKAMAGAHARA
    gods: {
      amaterasu: 1, // AMATERASU
      hachiman: 1, // HACHIMAN
      aji_suki_taka_hi_kone: 1, // AJI-SUKI-TAKA-HI-KONE
      ame_no_mi_kurami: 1, // AME-NO-MI-KURAMI
      ame_no_oshido_mimi: 1, // AME-NO-OSHIDO-MIMI
      takami_musubi: 1, // TAKAMI-MUSUBI
      susanoo: 1, // SUSANOO
      houou: 1, // HOUOU
      karasu_tengu: 2, // KARASU TENGU
      nobunaka: 2, // NOBUNAKA
      masakado: 2, // MASAKADO
      midori: 1, // MIDORI
      yasutaki: 1, // YASUTAKI
      koitashi: 1, // KOITASHI
      shitennoji_temple: 1, // SHITENNOJI TEMPLE
      tea_house: 1, // TEA HOUSE
      hinamatsuri: 1, // HINAMATSURI
    },
    design: {
      yoroi: 2, // YOROI
      silver_spear: 2, // SILVER SPEAR
      yari: 1, // YARI
      tanabata_cloak: 1, // TANABATA CLOAK
      hachimans_katana: 1, // HACHIMAN'S KATANA
      air_talisman: 1, // AIR TALISMAN
      earth_talisman: 1, // EARTH TALISMAN
      fire_talisman: 1, // FIRE TALISMAN
      water_talisman: 1, // WATER TALISMAN
      kirin: 1, // KIRIN
      bake_kujira: 1, // BAKE-KUJIRA
      aosaginobi: 1, // AOSAGINOBI
      miraculous_healing: 2, // MIRACULOUS HEALING
      mitsudomoe: 2, // MITSUDOMOE
      weakening_mist: 1, // WEAKENING MIST
      enforced_peace: 2, // ENFORCED PEACE
      yarijutsu: 2, // YARIJUTSU
      inspiration: 2, // INSPIRATION
      song_of_the_heavens: 1, // SONG OF THE HEAVENS
      butterfly_and_warrior: 1, // BUTTERFLY AND WARRIOR
      susanoos_blessing: 1, // SUSANOO'S BLESSING
      obstacles: 1, // OBSTACLES
      namazu: 1, // NAMAZU
    },
  },
  {
    id: 'greek-olympus',
    name: 'Olympus',
    blurb: 'Greek gods and heroes; Olympus powers up Greek characters.',
    pantheon: 'olympus', // OLYMPUS
    gods: {
      zeus: 1, // ZEUS
      poseidon: 1, // POSEIDON
      apollo: 1, // APOLLO
      hades: 1, // HADES
      ares: 1, // ARES
      ulysses: 1, // ULYSSES
      athena: 1, // ATHENA
      hera: 1, // HERA
      heracles: 2, // HERACLES
      theseus: 2, // THESEUS
      pythia: 1, // PYTHIA
      perseus: 1, // PERSEUS
      oracle_of_delphi: 1, // ORACLE OF DELPHI
      the_parthenon: 1, // THE PARTHENON
      labyrinth_of_crete: 1, // LABYRINTH OF CRETE
      market_of_thebes: 1, // MARKET OF THEBES
      panathenaea: 1, // PANATHENAEA
      the_plague_of_athens: 1, // THE PLAGUE OF ATHENS
    },
    design: {
      pegasus: 2, // PEGASUS
      ambrosia: 2, // AMBROSIA
      bow_of_ithaca: 2, // BOW OF ITHACA
      thunderbolt: 1, // THUNDERBOLT
      trident: 1, // TRIDENT
      staff_of_hermes: 1, // STAFF OF HERMES
      charioteer: 1, // CHARIOTEER
      calliope: 1, // CALLIOPE
      melpomene: 1, // MELPOMENE
      clio: 1, // CLIO
      thalia: 1, // THALIA
      euterpe: 1, // EUTERPE
      the_trojan_horse: 2, // THE TROJAN HORSE
      achilles_heel: 2, // ACHILLES' HEEL
      andromedas_rescue: 2, // ANDROMEDA'S RESCUE
      war_tactics: 2, // WAR TACTICS
      medusas_head: 1, // MEDUSA'S HEAD
      wall_of_athens: 1, // WALL OF ATHENS
      heroic_breath: 1, // HEROIC BREATH
      the_music_of_orpheus: 1, // THE MUSIC OF ORPHEUS
      charon: 1, // CHARON
      moly_antidote: 1, // MOLY ANTIDOTE
      the_sphinxs_riddle: 1, // THE SPHINX'S RIDDLE
    },
  },
  {
    id: 'aztec-tlalocan',
    name: 'Tlalocan',
    blurb: 'Aztec warriors and sacrifices; trade POWER for reserve.',
    pantheon: 'tlalocan', // TLALOCAN
    gods: {
      huitzilopochtli: 1, // HUITZILOPOCHTLI
      coatlicue: 1, // COATLICUE
      chalchiuhtlicue: 1, // CHALCHIUHTLICUE
      mictlantecuhtli: 1, // MICTLANTECUHTLI
      quetzalcoatl: 1, // QUETZALCOATL
      tezcatlipoca: 1, // TEZCATLIPOCA
      tlaloc: 2, // TLALOC
      ocelotl: 2, // OCELOTL
      ueman: 2, // UEMAN
      ollin: 1, // OLLIN
      chicomecoatl: 1, // CHICOMECOATL
      huey_teocalli: 1, // HUEY TEOCALLI
      pyramid_of_the_moon: 1, // PYRAMID OF THE MOON
      sacrificial_altar: 1, // SACRIFICIAL ALTAR
      palace_of_moctezuma: 1, // PALACE OF MOCTEZUMA
      tonalpohualli: 1, // TONALPOHUALLI
      tozoztontli: 1, // TOZOZTONTLI
    },
    design: {
      atlatl: 2, // ATLATL
      chimalli: 2, // CHIMALLI
      sacrificial_dagger: 1, // SACRIFICIAL DAGGER
      huitzauhqui: 1, // HUITZAUHQUI
      macuahuitl: 1, // MACUAHUITL
      cuatepoztli: 1, // CUATEPOZTLI
      pulque: 1, // PULQUE
      gladiatorial_sacrifice: 1, // GLADIATORIAL SACRIFICE
      tzompantlis: 1, // TZOMPANTLIS
      huitzilopochtlis_100_000: 1, // HUITZILOPOCHTLI'S 100,000
      xipe_totec_disguises: 1, // XIPE TOTEC DISGUISES
      paths_of_tehuli: 1, // PATHS OF TEHULI
      the_black_ant: 2, // THE BLACK ANT
      dart: 2, // DART
      war_chants: 2, // WAR CHANTS
      warriors_ritual: 2, // WARRIOR'S RITUAL
      active_sacrifice: 2, // ACTIVE SACRIFICE
      obsidian_hawk: 1, // OBSIDIAN HAWK
      tributes_of_conquest: 1, // TRIBUTES OF CONQUEST
      the_eagle_and_the_cactus: 1, // THE EAGLE AND THE CACTUS
      octli_toast: 1, // OCTLI TOAST
      the_theft_of_fire: 1, // THE THEFT OF FIRE
      mist_of_the_smoking_mirror: 1, // MIST OF THE SMOKING MIRROR
    },
  },
  {
    id: 'egyptian-nut',
    name: 'Nut',
    blurb: 'Egyptian gods, plagues and pharaohs; reuse your rival\'s events.',
    pantheon: 'nut', // NUT
    gods: {
      ra: 1, // RA
      isis: 1, // ISIS
      osiris: 1, // OSIRIS
      anubis: 1, // ANUBIS
      horus: 1, // HORUS
      bastet: 1, // BASTET
      hathor: 1, // HATHOR
      scorpion_king: 1, // SCORPION KING
      imhotep: 1, // IMHOTEP
      cleopatra: 1, // CLEOPATRA
      tutankhamun: 1, // TUTANKHAMUN
      nitocris: 1, // NITOCRIS
      wepwawet: 1, // WEPWAWET
      milo: 1, // MILO
      giza: 1, // GIZA
      kom_ombo: 1, // KOM OMBO
      karnak: 1, // KARNAK
      thebes: 1, // THEBES
      akhet: 1, // AKHET
      shemu: 1, // SHEMU
    },
    design: {
      scorpion_kings_mace: 2, // SCORPION KING'S MACE
      eye_of_ra: 1, // EYE OF RA
      book_of_the_dead: 1, // BOOK OF THE DEAD
      imsety: 1, // IMSETY
      duamutef: 1, // DUAMUTEF
      hapy: 1, // HAPY
      qebehsenuef: 1, // QEBEHSENUEF
      plague_of_frogs: 1, // PLAGUE OF FROGS
      blood_in_the_nile: 1, // BLOOD IN THE NILE
      plague_of_locusts: 1, // PLAGUE OF LOCUSTS
      three_days_of_darkness: 1, // THREE DAYS OF DARKNESS
      hail_and_fire: 1, // HAIL AND FIRE
      the_judgment_of_osiris: 2, // THE JUDGMENT OF OSIRIS
      death_blow: 2, // DEATH BLOW
      ankh: 2, // ANKH
      mummification: 2, // MUMMIFICATION
      gaze_of_khafre: 1, // GAZE OF KHAFRE
      eye_of_the_sun: 1, // EYE OF THE SUN
      the_seven_scorpions: 1, // THE SEVEN SCORPIONS
      deification: 1, // DEIFICATION
      flooding_of_the_nile: 1, // FLOODING OF THE NILE
      the_rise_of_amun: 1, // THE RISE OF AMUN
      the_mummys_curse: 1, // THE MUMMY'S CURSE
      beginnings_of_medicine: 1, // BEGINNINGS OF MEDICINE
      dates_for_the_gods: 1, // DATES FOR THE GODS
    },
  },
  {
    id: 'cthulhu-rlyeh',
    name: 'R\'lyeh',
    blurb: 'Great Old Ones and Mad Cultists from the deep.',
    pantheon: 'rlyeh', // R'LYEH
    gods: {
      cthulhu: 1, // CTHULHU
      nightgaunt: 1, // NIGHTGAUNT
      yog_sothoth: 1, // YOG-SOTHOTH
      hastur: 1, // HASTUR
      ithaqua: 1, // ITHAQUA
      dunwich_horror: 1, // DUNWICH HORROR
      wilbur: 1, // WILBUR
      dagon: 2, // DAGON
      byakhee: 2, // BYAKHEE
      olaus_wormius: 1, // OLAUS WORMIUS
      chthonian: 1, // CHTHONIAN
      keziah_mason: 1, // KEZIAH MASON
      carcosa: 1, // CARCOSA
      celaeno: 1, // CELAENO
      miskatonic: 1, // MISKATONIC
      plateau_of_leng: 1, // PLATEAU OF LENG
      the_trail: 1, // THE TRAIL
      great_old_one_invasion: 1, // GREAT OLD ONE INVASION
    },
    design: {
      necronomicon: 1, // NECRONOMICON
      book_of_eibon: 2, // BOOK OF EIBON
      cultes_des_goules: 1, // CULTES DES GOULES
      chariot_of_nodens: 1, // CHARIOT OF NODENS
      mask: 2, // MASK
      elder_sign: 1, // ELDER SIGN
      yellow_sign: 1, // YELLOW SIGN
      crystal_of_leng: 1, // CRYSTAL OF LENG
      shining_trapezohedron: 1, // SHINING TRAPEZOHEDRON
      alhazreds_lamp: 1, // ALHAZRED'S LAMP
      nyar_knocks_at_your_door: 2, // NYAR KNOCKS AT YOUR DOOR
      destruction: 2, // DESTRUCTION
      legions_of_the_tomb: 2, // LEGIONS OF THE TOMB
      tentacles_in_the_shadow: 2, // TENTACLES IN THE SHADOW
      rats: 2, // RATS
      gathered_shadows: 1, // GATHERED SHADOWS
      the_awakening: 1, // THE AWAKENING
      the_cats_of_ulthar: 1, // THE CATS OF ULTHAR
      the_haunter_of_the_dark: 1, // THE HAUNTER OF THE DARK
      the_hound: 1, // THE HOUND
      at_the_mountains_of_madness: 1, // AT THE MOUNTAINS OF MADNESS
      polaris: 1, // POLARIS
      mi_go: 1, // MI-GO
    },
  },
  {
    id: 'demons-underworld',
    name: 'Underworld',
    blurb: 'Demons from every mythology, each 2 POWER cheaper.',
    pantheon: 'underworld', // UNDERWORLD
    gods: {
      ymir: 1, // YMIR
      hela: 1, // HELA
      surtur: 1, // SURTUR
      o_tengu: 1, // O-TENGU
      yama_uba: 1, // YAMA-UBA
      karasu_tengu: 2, // KARASU TENGU
      hades: 1, // HADES
      apollo: 1, // APOLLO
      mictlantecuhtli: 1, // MICTLANTECUHTLI
      tezcatlipoca: 1, // TEZCATLIPOCA
      tlaloc: 2, // TLALOC
      anubis: 1, // ANUBIS
      osiris: 1, // OSIRIS
      seth: 1, // SETH
      colosseum: 1, // COLOSSEUM
      westminster: 1, // WESTMINSTER
      sacrificial_altar: 1, // SACRIFICIAL ALTAR
      phlegethon: 1, // PHLEGETHON
    },
    design: {
      axe: 2, // AXE
      sacrificial_dagger: 2, // SACRIFICIAL DAGGER
      scorpion_kings_mace: 1, // SCORPION KING'S MACE
      silver_spear: 1, // SILVER SPEAR
      ambrosia: 1, // AMBROSIA
      chimalli: 1, // CHIMALLI
      norse_armor: 1, // NORSE ARMOR
      annihilation: 2, // ANNIHILATION
      pain_and_life: 2, // PAIN AND LIFE
      wildfire: 2, // WILDFIRE
      yoni: 1, // YONI
      abode_of_apsu: 1, // ABODE OF APSU
      charon: 2, // CHARON
      mummification: 1, // MUMMIFICATION
      the_mummys_curse: 1, // THE MUMMY'S CURSE
      active_sacrifice: 2, // ACTIVE SACRIFICE
      the_black_ant: 1, // THE BLACK ANT
      infernal_possession: 2, // INFERNAL POSSESSION
      the_crypt: 1, // THE CRYPT
      last_breath: 2, // LAST BREATH
      firestorm: 1, // FIRESTORM
    },
  },
];
