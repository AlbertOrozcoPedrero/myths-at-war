# Handoff: 325 new cards (ERA II expansion) — data, engine integration, illustrations

You are working in the **Myths at War** repo (Expo / React Native, TypeScript). Read `AGENTS.md` first. This brief comes from a Claude Cowork session that transcribed binder photos of the physical cards into structured data. Your job has three parts, in this order: **(1) add the card data, (2) integrate the new mechanics in the engine, (3) draw pixel-art illustrations.** Commit after each part.

## Inputs

- `scripts/cards/cards.new.json` — the 325 new cards (companion file to this brief; same shape as `scripts/cards/cards.v2.json`). Put it there if it isn't already.
- `scripts/cards/cards.v2.json` — the existing 386-card catalog. The new cards were de-duplicated against it by English and Spanish name; none overlap.
- `scripts/cards/id-migration.json` — old printed-code IDs → v2 IDs. **Check first** whether `src/data/` already uses the v2 IDs (NC001 = Odin, NT001 = Asgard). If it still uses the old ones (NP001 = Odin), do that migration before anything else.
- Source photos: IMG_3018–IMG_3058 in the Claude project (not in the repo). Each card has `photo` pointing to its binder page.

## What is new

| Mythology | Pantheons | Characters | Resources | Events | Equipment | Summons | Actions | Total |
|---|---|---|---|---|---|---|---|---|
| Norse | 1 | 6 | 1 | 0 | 1 | 1 | 2 | 12 |
| Japanese | 0 | 5 | 1 | 0 | 0 | 1 | 3 | 10 |
| Greek | 1 | 6 | 1 | 0 | 2 | 0 | 1 | 11 |
| Aztec | 1 | 5 | 0 | 0 | 0 | 0 | 2 | 8 |
| Egyptian | 1 | 4 | 1 | 0 | 0 | 2 | 1 | 9 |
| Cthulhu | 0 | 5 | 1 | 0 | 0 | 0 | 0 | 6 |
| Celtic | 0 | 24 | 7 | 2 | 8 | 5 | 25 | 71 |
| Hindu (new) | 2 | 15 | 5 | 3 | 4 | 4 | 7 | 40 |
| Mesopotamian / Sumerian (new) | 2 | 21 | 6 | 3 | 3 | 4 | 9 | 48 |
| Native American (new) | 2 | 21 | 4 | 3 | 4 | 4 | 8 | 46 |
| Vodou (new) | 2 | 20 | 3 | 3 | 4 | 3 | 9 | 44 |
| Gray (no mythology) | 1 | 8 | 1 | 4 | 0 | 0 | 6 | 20 |
| **Total** | 13 | 140 | 31 | 18 | 26 | 24 | 73 | **325** |

All 325 are **ERA II** (`era: 2`). 42 binder slots were duplicates and were skipped (list at the end).

## 1. Card data

**ID scheme** (unchanged from v2): mythology letter + type letter + 3-digit number. New cards continue each group's numbering after the v2 catalog (e.g. Norse characters start at NC018, Celtic characters at KC003).

| Mythology | Letter | | Type | Letter |
|---|---|---|---|---|
| Norse | N | | Pantheon | T |
| Japanese | J | | Character | C |
| Greek | G | | Resource | R |
| Aztec | A | | Event | E |
| Egyptian | E | | Equipment | Q |
| Cthulhu | C | | Summon | S |
| Celtic | K | | Action | A |
| Gray (no mythology) | X | |  |  |
| **Hindu (new)** | **H** | |  |  |
| **Mesopotamian (new)** | **M** | |  |  |
| **Native American (new)** | **T** | |  |  |
| **Vodou (new)** | **V** | |  |  |

**Card shape** (one entry of `cards.new.json`):

```json
{
  "id": "KC004",
  "printedCode": "CP006",
  "name": "LUGH",
  "nameEs": "LUGH",
  "kind": "character",
  "mythology": "celtic",
  "era": 2,
  "traits": [
    "GOD",
    "HERO",
    "DRUID"
  ],
  "cost": 6,
  "attack": 3,
  "maxPower": 8,
  "effects": [
    {
      "timing": "confrontation",
      "text": "Give +1 ATTACK to all your characters with the trait HERO in your army.",
      "original": "ENFRENTAMIENTO: Da +1F a todos tus personajes con la clave Héroe en tu ejército."
    }
  ],
  "flavor": "He was reincarnated in several heroes, especially Cú Chulainn, the solar hero.",
  "flavorOriginal": "Llegó a reencarnarse en varios héroes, en especial en Cúchulainn, héroe solar.",
  "artist": "Javier Santamaría Carpio",
  "copies": null,
  "photo": "IMG_3019",
  "art": null
}
```

Field notes: `printedCode` is set only where the code on the card was clearly readable, otherwise `null` (printed codes are unreliable and are **not** IDs). `attack`/`maxPower` on equipment and summons are **modifiers** applied to the equipped character. `cost` is the POWER to bring a character into play, or to play/equip a design card. Action `timing` = when it can be played. Effect `timing`: `static` = always on; `reveal` = event text resolved when revealed from an oracle. `verify` = something to double-check with the owner. `art` is `null` until part 3. `copies` is `null` (deck counts not decided).

**Tasks**

1. Add `hindu`, `mesopotamian`, `native-american` and `vodou` to the data mythology type, and give each a palette next to the existing ones in `src/config.ts` (`color`, `colorLight`, `colorDark`, like `PANTHEON_CONFIG`). Suggested base colours: Hindu saffron `#ff9933`, Mesopotamian lapis `#2d5fa8`, Native American turquoise `#3fb8a4`, Vodou purple `#6b2d8f`. Make sure Celtic has a palette too.
2. Merge `cards.new.json` into the catalog the same way `cards.v2.json` feeds `src/data/cards/*.ts` (via the `scripts/cards/` scripts). Each new mythology gets its own file.
3. Show the new mythologies in the card gallery (`src/ui/screens/CardGallery.tsx`) and add an ERA filter.
4. `npx tsc --noEmit` and `npx expo lint` must pass.

## 2. Engine integration

Encode each card's effects in the structured ability format already used in `src/data/abilities/` (see `scripts/cards/texts.ts`). If you have access to the project docs `claude/game-mechanics.md`, `claude/card-texts.md` and `claude/engine-questions.md`, read them first. The new cards introduce these mechanics — implement them as general engine rules, not per-card special cases:

| Mechanic | Rule to implement | Example cards |
|---|---|---|
| **Exile zone (destierro)** | A per-player zone separate from the discard pile. Cards move there from discard piles; some cards count it or return cards from it. | City of Kapko, Baron Samedi, Maman Brigitte, Ayizan, Summoning Circle, The Grimoire |
| **Voodoo counters** | Counters placed on characters; other cards count, move or spend them. | The Crossroads, Erzulie Freda, Ghede, Lenglensou, Body Control, Kalfu's Smile |
| **Portal (actions that stay in play)** | Action with trait PORTAL: "Put this card into play permanently in your pantheon"; its static text then applies. | Diwali, Doctrine of the Soul, Death of Madhu and Kaitabha, Ishtar's Healing, Izanami's Curse; Maneki Neko searches for a portal |
| **News (actions that stay on an oracle)** | Action with trait NEWS: put permanently on an oracle; its static text affects that oracle. Trisha destroys News. | Yoruba Tradition, Cerberus's Watch, Kelpie Sighting |
| **Summon subtypes** | Summons now carry BLESSING, LEGEND, SPIRIT, SACRIFICE, PLAGUE, RUNE. Rule unchanged: a summon can only be equipped to a SUMMONER character. | Mistletoe Rite, Anzu, Vetala, Judgment of Ammit, Boils and Sores, Zohl |
| **Created characters (tokens)** | Create characters with given stats (ATK / cost / MAX / POWER) and traits; some are destroyed at end of turn or confrontation. | Hanuman, Tawiskaron, The Celestial Island, Jogaoh, Nemeton, Takeyama, Creation, Kwakwaka'wakw |
| **Created equipment** | Create a weapon/armour with given modifiers and equip it. | Sigtuna, Lady of the Lake |
| **Extra weapon slots** | "Can carry two weapons" / "up to eight weapons". | Shiva, Ninurta, Artemis, Kali |
| **Drain (agotar)** | Remove all POWER from a character; different from tire. | Sedna, Druidic Counsel, Izanami, Pyramid Mazes |
| **Transfers** | "Transfer" = POWER moved from reserve to oracles in the distribution phase. Cards change the amount (per turn or permanently). | Eridu, Gros-Bon-Ange, Boils and Sores, Tribal Dance |
| **Phase reordering** | Events/abilities that change the order of phases for a turn. | World Renewal, Samsara, Ganesha |
| **Starting player change** | Become the starting player. | Tribal Dance, Cromlech |
| **Ability timing swaps** | Change abilities from INFLUENCE to CONFRONTATION (of a character, resource, pantheon, or all equipment). | Diancecht, Finn McCool, Beltane, Twyn Path, Lunar Calendar |
| **Copy / cancel abilities and texts** | Copy another card's ability, ATK or MAX POWER; cancel or remove abilities, traits or whole texts; restore removed ones. | Inanna, Mataji, Ghatanothoa, Isse, Amrita, Ogham Script, Queimada, Offerings |
| **Assignment cost changes** | Raise/lower the POWER cost to assign characters to the battlefield; characters that cannot be assigned. | Kawataro, Moctezuma, Ishtar's Gaze, Protection of Orochi, Hunahpu, Peace Pipe, Peace Pipe Rite |
| **Margin of victory changes** | Add to or subtract from the battle differential. | Apkallu, Tristan |
| **God of Gods threshold** | Raise the God of Gods victory threshold (`RULES.godOfGodsThreshold`) permanently. | Tactical Advantage |
| **Hand limit** | Increase the hand limit by 1 (add a hand-limit rule if there is none). | Prajapati |
| **Mythology-aware effects** | Count distinct mythologies, change a card's mythology, target "character without mythology". | Hiawatha and Deganawidah, Transformation, Pyramids in Antarctica, Blood Cauldron |
| **Static keywords** | Enters play tired; cannot be destroyed; cannot meditate; cannot be assigned; cannot be targeted. | Franky, Mummy, Ashurbanipal, Enkidu, Hunahpu, Angus |

**Approach:** build the shared mechanics first, with engine tests. Then encode cards mythology by mythology, starting with one new mythology end-to-end (pantheon, characters, resources, events, design cards) and a playable structure deck in `src/data/decks.ts`. Cards you can't encode yet stay text-only and appear in the "not encoded" list. Cards with a `verify` note have ambiguous text — ask the owner rather than guess.

## 3. Illustrations

Every card needs a **hand-composed pixel-art illustration**: new art inspired by the scene on the real card, **not** a pixelated photo. The reference is Odin: `assets/cards/norse/NC001.png`, drawn by `scripts/pixel-art/NC001_odin.py` with the helper `scripts/pixel-art/pa.py` (canvas, shapes, ASCII sprites, outlines).

- **Canvas:** 64×44 px for portrait cards; pantheons are landscape (64×~32). Save a 4× nearest-neighbour PNG to `assets/cards/<mythology>/<ID>.png`.
- **Style:** limited palette (~20–35 colours), 1-px dark outline around figures, dithered sky/ground bands, a silhouette that reads at board size (56×78 px card). Use the mythology's palette as the dominant accent so cards read by mythology at a glance.
- **Composition:** use the card's name, traits and flavor text for the scene: one subject, simple background. E.g. Ganesha: elephant-headed god seated at a doorway. Tipi: three tipis under a red desert sky. Maneki Neko: white beckoning cat. Baron Samedi: skull-faced figure in a top hat in a cemetery.
- **Workflow:** one small Python script per card (like `NC001_odin.py`) so the art can be tweaked later; register each PNG in `src/data/art.ts` by ID. Render a contact sheet per mythology and **look at it** before moving on; redraw anything that doesn't read at board size.
- **Order:** pantheons and characters first (they are on the board most), then resources and events, then design cards.

## Done when

- [ ] All 325 cards are in `src/data/` with the IDs from `cards.new.json`; typecheck and lint pass.
- [ ] The four new mythologies have palettes and show in the gallery; the ERA filter works.
- [ ] The shared mechanics are implemented and tested; each new mythology has a playable structure deck.
- [ ] Every card has pixel art in `assets/cards/`, registered in `src/data/art.ts`.
- [ ] A short report back: cards not encoded and open `verify` questions.

## Cards to check (`verify`)

- **NS006** Zohl: rune drawn is Algiz
- **AA014** The Hunter: code AA017; duration not stated
- **ES009** Judgment of Ammit: code partly read (AI006 or EI006?) - VERIFY mythology
- **KC009** Ankou: cost partly hidden (4?)
- **KC017** Lancelot: artist VERIFY
- **KQ008** Winged Helm: code CX006 (Celtic) although Valkyrie theme - VERIFY
- **KA012** Doctrine of the Soul: new subtype PORTAL: action that stays in play in the pantheon
- **KA018** Lunar Calendar: duration not stated (this turn?)
- **HC008** Ganesha: TRANSFER phase = distribution phase? VERIFY
- **HC014** Vinata: signed copy
- **HR001** Nammu: printed code looks like HR004 (Hindu) though Nammu is Sumerian - VERIFY mythology
- **ME001** Descent Into the Underworld: duration not stated (this turn?)
- **TC016** Oskeha, the Ferret: name spelling VERIFY
- **TC019** Sitting Bull: printed name is SESONDOWAH (misprint): flavor describes Sitting Bull. VERIFY name
- **TR001** Kwakwaka'Wakw: no "Tire" cost printed - VERIFY
- **TR004** Tipi: no "Tire" cost printed - VERIFY
- **TE001** Peace Pipe Rite: "con menos de 2P en su reserva" read as controller reserve - VERIFY
- **VT001** City of Kapko: new zone: EXILE (destierro)
- **VR002** Summoning Circle: no "Tire" cost printed - VERIFY
- **VR003** The Cemetery: no "Tire" cost printed - VERIFY
- **VE002** Soul Transfer: duration not stated
- **VE003** Transformation Into Gros-Bon-Ange: duration not stated
- **VA009** Yoruba Tradition: new subtype NEWS (Noticia): action that stays on an oracle
- **XC015** Trisha: NEWS (Noticia) = new trait on some actions
- **XE005** Words of Happiness: promo card (PRME002)

## Card list

Full data is in `cards.new.json`; this table is for reading.

### Norse

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| NT003 | Nidavellir | pantheon | Reserve 19 |  | **INFLUENCE:** Reduce by 1 POWER the cost of weapons and armour when you equip them to your characters this turn. |
| NC018 | Gridr | character | Cost 7 · ATK 4 · MAX 9 | Goddess, Summoner, Jotun | **CONFRONTATION:** Cancel a character's ability. |
| NC019 | Alviss | character | Cost 6 · ATK 2 · MAX 8 | God, Smith, Dvergar | **INFLUENCE:** Give +1 ATTACK permanently to an Armour. |
| NC020 | Bergelmir | character | Cost 4 · ATK 2 · MAX 4 | Jotun, Smith | **INFLUENCE:** Tire a weapon. |
| NC021 | Hreidmar | character | Cost 4 · ATK 2 · MAX 6 | Warrior, King, Dvergar | **CONFRONTATION:** Move to its pantheon a character with less ATTACK than Hreidmar. |
| NC022 | Brenna | character | Cost 3 · ATK 1 · MAX 5 | Goddess, Warrior, Valkyrie | **INFLUENCE:** Give the trait WARRIOR to your character; if it is Norse, permanently. |
| NC023 | Yvette | character | Cost 2 · ATK 1 · MAX 2 | Valkyrie, Warrior | — |
| NR006 | Sigtuna | resource | Cost 2 | Norse | **INFLUENCE:** Create an armour (+1 ATTACK / 0 cost / -1 MAX POWER) and equip it to one of your characters. |
| NQ008 | Amulet of Brokkr | equipment | Cost 1 · ATK +0 · MAX +0 | Amulet | **INFLUENCE:** This character can use its ability even while tired. |
| NS006 | Zohl | summon | Cost 0 · MAX -1 | Rune, Unique | **INFLUENCE:** Give +1 MAX POWER permanently to an armour. |
| NA012 | Brokkr's Forge | action | Cost 1 |  | **CONFRONTATION:** Swap the MAX POWER and ATTACK of an armour. |
| NA013 | Jormungandr | action | Cost 1 |  | **INFLUENCE:** Destroy your mortal: destroy a resource. |

### Japanese

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| JC020 | Izanagi | character | Cost 8 · ATK 5 · MAX 9 | God, Summoner | **INFLUENCE:** Give -3 MAX POWER permanently to a God. |
| JC021 | Izanami | character | Cost 7 · ATK 4 · MAX 9 | Goddess, Summoner | **INFLUENCE:** Choose an enemy character: its controller chooses whether to remove 2 POWER from their reserve or drain the character. |
| JC022 | Kasai | character | Cost 3 · ATK 1 · MAX 5 | Kitsune, Creature | **CONFRONTATION:** Move your SAMURAI from your discard pile to the battlefield. |
| JC023 | Kawataro | character | Cost 3 · ATK 1 · MAX 3 | Kappa, Creature | **INFLUENCE:** After Kawataro is assigned, the assignment cost of the next character assigned this turn increases by 4 POWER. |
| JC024 | Rokurokubi | character | Cost 2 · ATK 1 · MAX 2 | Yokai | **CONFRONTATION:** Remove 1 POWER from the opponent's reserve. |
| JR006 | Takeyama | resource | Cost 2 | Japanese | **INFLUENCE:** Create an ASHIGARU character (1 ATTACK / 0 cost / 2 MAX POWER). |
| JS007 | Hebi | summon | Cost 0 · MAX -2 | Spirit, Unique | **INFLUENCE:** Tire a character with 0 MAX POWER. |
| JA018 | Izanami's Curse | action | Cost 1 | Portal, Unique | A player who uses their pantheon's ability removes 1 POWER from their reserve.<br>**INFLUENCE:** Put this card into play permanently in your pantheon. |
| JA019 | Jorogumo | action | Cost 0 |  | **CONFRONTATION:** Tire your summoner: give -2 MAX POWER permanently to a character. |
| JA020 | Protection of Orochi | action | Cost 0 |  | **INFLUENCE:** Increase by 1 the assignment cost of all characters whose mythology differs from their controller's pantheon. |

### Greek

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| GT003 | Pallanteum | pantheon | Reserve 19 |  | **CONFRONTATION:** Ready your character with the trait HERO. |
| GC019 | Achilles | character | Cost 4 · ATK 2 · MAX 6 | Warrior, Hero | **CONFRONTATION:** Double the ATTACK of the weapon equipped on Achilles. |
| GC020 | Artemis | character | Cost 4 · ATK 2 · MAX 6 | Goddess, Hunter | Can carry two weapons.<br>**CONFRONTATION:** Ready your HERO. |
| GC021 | Aphrodite | character | Cost 3 · ATK 0 · MAX 5 | Goddess, Summoner | **INFLUENCE:** Give +1 MAX POWER permanently to your character. |
| GC022 | Leonidas | character | Cost 3 · ATK 1 · MAX 4 | Unique, Hero | **CONFRONTATION:** Tire Leonidas: give +1 ATTACK to your HEROES. |
| GC023 | Jason | character | Cost 2 · ATK 1 · MAX 2 | Hero, Warrior | **INFLUENCE:** Give +1 ATTACK to a weapon. |
| GC024 | Galatea | character | Cost 1 · ATK 0 · MAX 3 | Summoner, Muse | **CONFRONTATION:** Tire Galatea: ready up to two Greek characters. |
| GR006 | Stygian Lagoon | resource | Cost 2 | Greek | **CONFRONTATION:** Tire Stygian Lagoon: gain 2 POWER on your HERO in your oracle. |
| GQ010 | Bow of Ses | equipment | Cost 2 · ATK +1 · MAX +0 | Weapon | **CONFRONTATION:** Return a removed ability to your pantheon. |
| GQ011 | Shield of Perseus | equipment | Cost 1 · ATK +0 · MAX +1 | Armor | Other players' actions cannot remove POWER from this character. |
| GA019 | Olympian Betrayal | action | Cost 2 | Environment | **CONFRONTATION:** Gain 1 POWER on all your created characters. |

### Aztec

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| AT003 | El Dorado | pantheon | Reserve 18 |  | **CONFRONTATION:** Gain 1 POWER for each Aztec character in your army. |
| AC019 | Isse | character | Cost 8 · ATK 5 · MAX 9 | Goddess, Summoner | **INFLUENCE:** Remove the text of a card in an oracle or a pantheon. |
| AC020 | Coyolxauhqui | character | Cost 4 · ATK 2 · MAX 6 | Goddess, Seer | **INFLUENCE:** Ready your Aztec character. |
| AC021 | Xbalanque | character | Cost 4 · ATK 2 · MAX 6 | Warrior, Twin | **INFLUENCE:** Give the trait WARRIOR to your character. |
| AC022 | Moctezuma | character | Cost 3 · ATK 2 · MAX 5 | Warrior | **INFLUENCE:** Reduce by 1 POWER the assignment cost of your next Aztec character assigned this turn. |
| AC023 | Hunahpu | character | Cost 0 · ATK 0 · MAX 3 | Summoner, Twin | Cannot be assigned to the battlefield. |
| AA014 | The Hunter | action | Cost 1 |  | **INFLUENCE:** Swap a character's ATTACK and its cost. |
| AA015 | Tlahtocolli Sacrifice | action | Cost 1 |  | **CONFRONTATION:** Destroy your mortal: gain half its cost in POWER in your oracle. |

### Egyptian

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| ET003 | Geb | pantheon | Reserve 19 |  | **CONFRONTATION:** Gain 1 POWER on your Egyptian characters. |
| EC020 | Apophis | character | Cost 6 · ATK 3 · MAX 8 | God, Summoner, Exiled | **INFLUENCE:** Your opponents' next event is discarded without effect. |
| EC021 | Amenhotep Iii | character | Cost 4 · ATK 2 · MAX 6 | Pharaoh, Builder | **CONFRONTATION:** Ready a resource with cost 2 or less; you may use it again this turn. |
| EC022 | Sekhmet | character | Cost 4 · ATK 2 · MAX 6 | Goddess, Warrior | **CONFRONTATION:** Ready your Egyptian character. |
| EC023 | Ahmose | character | Cost 2 · ATK 2 · MAX 3 | Warrior, Builder | Costs 1 POWER less for Nut.<br>**INFLUENCE:** Take a card from the bottom of your oracle and put it on top of that oracle. |
| ER007 | Pillar of Edfu | resource | Cost 1 | Egyptian | **CONFRONTATION:** Tire another of your resources: give +2 ATTACK to your character. |
| ES008 | Boils and Sores | summon | Cost 0 · MAX -1 | Plague, Unique | **INFLUENCE:** Destroy Boils and Sores: permanently reduce all transfers by 1. |
| ES009 | Judgment of Ammit | summon | Cost 0 · MAX -2 | Sacrifice, Unique | **CONFRONTATION:** Destroy one of your equipments: destroy an enemy equipment. |
| EA021 | Inspection of Khufu | action | Cost 0 |  | **INFLUENCE:** Tire your BUILDER: ready your resource with cost 2 or less, and you may use it again. |

### Cthulhu

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| CC019 | Nyarlathotep | character | Cost 8 · ATK 5 · MAX 9 | God, Great Old One | **INFLUENCE:** Destroy your mortal: remove up to 3 POWER from an enemy character. |
| CC020 | Ghatanothoa | character | Cost 7 · ATK 4 · MAX 9 | Great Old One, God | **INFLUENCE:** Destroy your mortal and name a card: cancel all effects of cards with that name. |
| CC021 | Ghoul | character | Cost 3 · ATK 2 · MAX 4 | Monster | **CONFRONTATION:** Move a character from a discard pile under an oracle of its controller. |
| CC022 | Shoggoth | character | Cost 3 · ATK 1 · MAX 5 | Monster | **INFLUENCE:** Give -1 MAX POWER permanently to this character (minimum 0): give +1 ATTACK permanently to this character. |
| CC023 | Charles Dexter Ward | character | Cost 2 · ATK 1 · MAX 2 | Madman | **INFLUENCE:** Give the trait MADMAN to a character. |
| CR006 | Curiosity Shop | resource | Cost 3 | Cthulhu Mythos | **INFLUENCE:** Move a GREAT OLD ONE with more than half its MAX POWER from your oracle to your pantheon. |

### Celtic

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| KC003 | Danu | character | Cost 7 · ATK 4 · MAX 9 | Goddess, Summoner | **CONFRONTATION:** Gain 1 POWER on your characters with the trait SUMMONER. |
| KC004 | Lugh | character | Cost 6 · ATK 3 · MAX 8 | God, Hero, Druid | **CONFRONTATION:** Give +1 ATTACK to all your characters with the trait HERO in your army. |
| KC005 | Balor | character | Cost 5 · ATK 2 · MAX 5 | Demon, Summoner | **CONFRONTATION:** Destroy a drained mortal. |
| KC006 | Cernunnos | character | Cost 5 · ATK 3 · MAX 7 | God, Druid, Summoner | **INFLUENCE:** Gain 1 POWER on a character with the trait CREATURE in your oracle. |
| KC007 | Morrigan | character | Cost 5 · ATK 2 · MAX 7 | Goddess, Druid, Summoner | **CONFRONTATION:** Gain 2 POWER on your character. |
| KC008 | Nuada | character | Cost 5 · ATK 3 · MAX 7 | Hero, Warrior, King | **CONFRONTATION:** Double the ATTACK of a weapon equipped on Nuada. |
| KC009 | Ankou | character | Cost 4 · ATK 2 · MAX 6 | God, Demon | **INFLUENCE:** Destroy your Celtic character: move your mortal from your discard pile to your pantheon. |
| KC010 | Arthur | character | Cost 4 · ATK 2 · MAX 4 | Warrior, King, Unique | **INFLUENCE:** Equip a weapon to Arthur without paying its cost. |
| KC011 | Brigid | character | Cost 4 · ATK 2 · MAX 6 | Goddess, Fire | **CONFRONTATION:** If you win the confrontation, gain POWER equal to half the margin of victory. |
| KC012 | Cu Chulainn | character | Cost 4 · ATK 2 · MAX 6 | Hero, Warrior | **CONFRONTATION:** Give +1 ATTACK to Cú Chulainn for each tired character on the battlefield. |
| KC013 | Diancecht | character | Cost 4 · ATK 1 · MAX 6 | God, Summoner, Druid | **INFLUENCE:** Change a resource's ability from INFLUENCE to CONFRONTATION. |
| KC014 | Epona | character | Cost 4 · ATK 2 · MAX 6 | Goddess, Queen | **CONFRONTATION:** Remove all ATTACK bonuses from a character. |
| KC015 | Guttuatr | character | Cost 4 · ATK 2 · MAX 6 | Druid | **INFLUENCE:** Destroy your mortal: give +3 ATTACK to Guttuatr. |
| KC016 | Gwydion | character | Cost 4 · ATK 2 · MAX 6 | Hero, Unique | **CONFRONTATION:** Gain 1 POWER for each summoner in your army. |
| KC017 | Lancelot | character | Cost 4 · ATK 2 · MAX 6 | Knight, Warrior | **INFLUENCE:** Gain 1 POWER on Lancelot. |
| KC018 | Merlin | character | Cost 4 · ATK 1 · MAX 6 | Summoner, Seer, Unique | **CONFRONTATION:** Draw a card. |
| KC019 | Angus | character | Cost 3 · ATK 1 · MAX 5 | God | **INFLUENCE:** No action can target Angus. |
| KC020 | Finn Mccool | character | Cost 3 · ATK 1 · MAX 3 | Warrior, Druid | **INFLUENCE:** Change a pantheon's ability from INFLUENCE to CONFRONTATION. |
| KC021 | Manannan | character | Cost 3 · ATK 1 · MAX 5 | Hero, Summoner | **CONFRONTATION:** Give -1 ATTACK to an enemy character. |
| KC022 | Tristan | character | Cost 3 · ATK 2 · MAX 5 | Knight, Hero | **CONFRONTATION:** Reduce the margin of victory by 1. |
| KC023 | Cathbad | character | Cost 2 · ATK 0 · MAX 4 | Druid, Summoner | **CONFRONTATION:** Tire Cathbad: give +1 ATTACK to your druids. |
| KC024 | Vercingetorix | character | Cost 2 · ATK 1 · MAX 2 | Druid, Warrior | — |
| KC025 | Tuan Mac Cairill | character | Cost 1 · ATK 1 · MAX 3 | Creature | — |
| KC026 | Ogmios | character | Cost 0 · ATK 0 · MAX 2 | God | — |
| KR001 | Cromlech | resource | Cost 2 |  | **INFLUENCE:** Tire Cromlech: if this ability has not been used this turn, you become the starting player. |
| KR002 | Forest of Nevet | resource | Cost 1 | Forest | **INFLUENCE:** Tire Forest of Nevet: gain 1 POWER on your summoner. |
| KR003 | Giant's Causeway | resource | Cost 1 |  | Costs 1 POWER more for Asgard.<br>**INFLUENCE:** Tire Giant's Causeway: gain 1 POWER on a god with cost higher than 5 in your oracle. |
| KR004 | Hadrian's Wall | resource | Cost 1 |  | **CONFRONTATION:** Tire Hadrian's Wall: gain 1 POWER on one or two characters in your pantheon. |
| KR005 | Lia Fail | resource | Cost 3 | Unique, Celtic | **INFLUENCE:** Tire Lia Fail: give +2 ATTACK and 1 POWER to your character. |
| KR006 | Nemeton | resource | Cost 2 | Celtic | **INFLUENCE:** Create a character with the traits DRUID and SUMMONER (0 ATTACK / 0 cost / 2 MAX POWER). |
| KR007 | Twyn Path | resource | Cost 1 |  | **INFLUENCE:** Tire Twyn Path: change a resource's abilities from INFLUENCE to CONFRONTATION. |
| KE001 | Beltane | event |  | Festival | **When revealed:** Change the abilities of all resources from INFLUENCE to CONFRONTATION until end of turn. |
| KE002 | Lughnasadh | event |  |  | **When revealed:** Discard all festivals without effect until the end of the next TRANSFER phase. |
| KQ001 | Bear Cloak | equipment | Cost 1 · ATK +0 · MAX +1 | Armor | This character has the trait CREATURE. |
| KQ002 | Creek Badge | equipment | Cost 1 · ATK +0 · MAX +3 | Armor | — |
| KQ003 | Gae Bolg | equipment | Cost 2 · ATK +1 · MAX +1 | Weapon | **CONFRONTATION:** Remove up to 2 POWER from an oracle. |
| KQ004 | Javelin | equipment | Cost 2 · ATK +0 · MAX -1 | Weapon | Can only be used from the pantheon.<br>**CONFRONTATION:** Remove 1 POWER from an enemy character. |
| KQ005 | Magic Cauldron | equipment | Cost 2 · ATK +0 · MAX +0 | Cauldron | Costs 1 POWER less for druids.<br>**INFLUENCE:** Tire this character: give +2 ATTACK to your character. |
| KQ006 | Shield | equipment | Cost 1 · ATK +0 · MAX +1 | Armor | This character's other equipment cannot be tired or destroyed. |
| KQ007 | Spear of Lugh | equipment | Cost 3 · ATK +1 · MAX +0 | Weapon, Unique, Celtic | Can only be equipped to a god.<br>**CONFRONTATION:** Tire or ready a character. |
| KQ008 | Winged Helm | equipment | Cost 1 · ATK +0 · MAX +1 | Armor | This character has the trait VALKYRIE. |
| KS001 | Druidic Ritual | summon | Cost 0 · MAX -1 | Blessing, Unique | **CONFRONTATION:** Destroy your mortal: draw a card. |
| KS002 | Favour of the Undines | summon | Cost 0 · MAX -2 | Blessing, Unique | **INFLUENCE:** Look at the top card of an unrevealed oracle; you may put it at the bottom of that oracle. |
| KS003 | Geasa | summon | Cost 0 · MAX -1 | Blessing, Unique | **INFLUENCE:** Give +1 ATTACK to a weapon. |
| KS004 | Mistletoe Rite | summon | Cost 0 · MAX -1 | Blessing, Unique | **INFLUENCE:** Give -1 MAX POWER permanently to this summoner (minimum 0): give +1 ATTACK permanently to a god. |
| KS005 | Queimada | summon | Cost 0 · MAX -2 | Blessing, Unique | **INFLUENCE:** Remove a trait from an enemy character. |
| KA002 | Ard Ri | action | Cost 0 |  | **CONFRONTATION:** Each player gains 2 POWER on a character in the confrontation. |
| KA003 | Arthur's Honour | action | Cost 1 |  | **INFLUENCE:** Give +1 ATTACK permanently and the trait KNIGHT to your character. |
| KA004 | Balor's Gaze | action | Cost 0 |  | **CONFRONTATION:** Tire a character with 0 MAX POWER. |
| KA005 | Banshee Howl | action | Cost 1 |  | **INFLUENCE:** Remove 2 POWER from a character with the trait GOD. |
| KA006 | Battle Frenzy | action | Cost 1 |  | **CONFRONTATION:** Give +3 ATTACK to your tired character. |
| KA007 | Blessing of the Matronae | action | Cost 0 |  | **CONFRONTATION:** Remove 1 POWER from your mortal: gain 2 POWER on your God. |
| KA008 | Blood Cauldron | action | Cost 0 |  | **INFLUENCE:** Remove 1 POWER from two characters of different mythologies. |
| KA009 | Challenge of the Cytharul | action | Cost 0 |  | **CONFRONTATION:** Gain POWER equal to your discarded mortals (maximum 3). |
| KA010 | Conchobar's Decision | action | Cost 1 |  | **CONFRONTATION:** Give 1 POWER to all your characters in your pantheon. |
| KA011 | Credne's Healing | action | Cost 0 |  | **CONFRONTATION:** Equip a weapon on your character from your discard pile. |
| KA012 | Doctrine of the Soul | action | Cost 0 | Portal, Unique | Your summoners with at least one summon equipped gain +1 ATTACK.<br>**INFLUENCE:** Put this card into play permanently in your pantheon. |
| KA013 | Druidic Counsel | action | Cost 0 |  | **CONFRONTATION:** Drain your summoner: redistribute the removed POWER among your characters. |
| KA014 | Ibar Aibar | action | Cost 0 |  | **CONFRONTATION:** Destroy a summon on the battlefield or in a pantheon. |
| KA015 | Knight of Cornwall | action | Cost 0 |  | **CONFRONTATION:** Tire your character in your pantheon: choose an enemy resource; it won't ready in the next reorganization phase. |
| KA016 | Lady of the Lake | action | Cost 1 |  | **CONFRONTATION:** Create a weapon (+1 ATTACK / +0 MAX POWER / 0 cost) and equip it to a character of your mythology. |
| KA017 | Laughter of the Woods | action | Cost 0 |  | **CONFRONTATION:** Use the ability of a character in your pantheon as if it were on the battlefield. |
| KA018 | Lunar Calendar | action | Cost 0 |  | **INFLUENCE:** Change the abilities of all equipment from INFLUENCE to CONFRONTATION. |
| KA019 | Ogham Script | action | Cost 0 |  | **INFLUENCE:** Play a removed ability of one of your cards. |
| KA020 | Oisin's Curse | action | Cost 0 |  | **CONFRONTATION:** Choose a character with 0 MAX POWER: its ATTACK doesn't count in this resolution. |
| KA021 | Sickle and Laurel | action | Cost 1 |  | **INFLUENCE:** Your opponents discard a card from their hand if possible. |
| KA022 | Tales of the Elders | action | Cost 0 |  | **CONFRONTATION:** Tire two enemy characters of different mythologies. |
| KA023 | Transformation | action | Cost 0 |  | **INFLUENCE:** Choose a character in an oracle or pantheon: change its mythology to another one in the game. |
| KA024 | Voyage of Brendan | action | Cost 1 |  | **CONFRONTATION:** Immediately play two consecutive actions. |
| KA025 | War Paint | action | Cost 0 |  | **CONFRONTATION:** Tire your mortal: tire an enemy mortal. |
| KA026 | Wicker Man | action | Cost 0 |  | **INFLUENCE:** Cancel a character's ability. |

### Hindu (new)

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| HT001 | Loka | pantheon | Reserve 18 |  | Your characters can meditate in CONFRONTATION.<br>**INFLUENCE:** Give the trait GOD to a character until your next INFLUENCE phase. |
| HT002 | Naraka | pantheon | Reserve 19 |  | **CONFRONTATION:** Tire your character with the trait SUMMONER: draw a card. |
| HC001 | Vishnu | character | Cost 8 · ATK 5 · MAX 9 | God, Warrior | **CONFRONTATION:** Your Hindu character gains as much POWER as needed to reach its MAX POWER. |
| HC002 | Durga | character | Cost 7 · ATK 4 · MAX 9 | Goddess, Warrior | **CONFRONTATION:** Destroy your mortal: draw cards equal to half its MAX POWER. |
| HC003 | Lakshmi | character | Cost 7 · ATK 4 · MAX 9 | Goddess, Summoner | **CONFRONTATION:** All characters on the battlefield gain 1 POWER. |
| HC004 | Bhudevi | character | Cost 6 · ATK 3 · MAX 8 | Goddess, Summoner, Earth | **CONFRONTATION:** Give -2 ATTACK to your character that is not drained: gain 2 POWER on your character in your oracle. |
| HC005 | Hanuman | character | Cost 6 · ATK 3 · MAX 8 | God, King, Creature | **INFLUENCE:** Remove 1 POWER from Hanuman: create a spirit (character 1 ATTACK / 2 MAX POWER) and gain 1 POWER on it. |
| HC006 | Shiva | character | Cost 6 · ATK 3 · MAX 8 | God, Warrior | Can carry two weapons.<br>**CONFRONTATION:** Remove 1 POWER from all your characters: gain as much POWER as you removed. |
| HC007 | Gajendra | character | Cost 5 · ATK 3 · MAX 6 | King, Creature | **CONFRONTATION:** Your opponent must target Gajendra with their next action, or pass. |
| HC008 | Ganesha | character | Cost 5 · ATK 3 · MAX 5 | God, Seer, Guardian | **INFLUENCE:** Tire Ganesha: next turn all players play the TRANSFER phase after CONFRONTATION. |
| HC009 | Brahma | character | Cost 4 · ATK 2 · MAX 6 | God, Seer, Sage | **INFLUENCE:** Reveal, or turn face down, a card in an oracle that has no POWER on it. |
| HC010 | Kali | character | Cost 4 · ATK 1 · MAX 6 | Goddess | Can carry up to eight weapons. |
| HC011 | Krishna | character | Cost 4 · ATK 2 · MAX 6 | Hero, King | **INFLUENCE:** Tire your mortal: give 2 POWER to your God. |
| HC012 | Kubera | character | Cost 4 · ATK 2 · MAX 6 | God | **CONFRONTATION:** Gain 2 POWER. |
| HC013 | Mataji | character | Cost 4 · ATK 2 · MAX 4 | Summoner, Seer | **INFLUENCE:** Copy the ability of a mortal in your discard pile. |
| HC014 | Vinata | character | Cost 3 · ATK 1 · MAX 5 | Creature, Queen | **CONFRONTATION:** Tire a character with the trait GOD. |
| HC015 | Bali | character | Cost 2 · ATK 1 · MAX 2 | King | **CONFRONTATION:** Permanently regain control of a character. |
| HR001 | Nammu | resource | Cost 1 |  | **INFLUENCE:** Tire Nammu: give control of this resource to your opponent permanently; take control of an opposing resource permanently. |
| HR002 | Narmada | resource | Cost 2 | River | **CONFRONTATION:** Tire Narmada: ready your character. |
| HR003 | Patala | resource | Cost 1 |  | **INFLUENCE:** Tire Patala: tire an equipment. |
| HR004 | Prajapati | resource | Cost 1 | Hindu, Seer | Your hand limit increases by 1. |
| HR005 | Red Fort of Agra | resource | Cost 3 | Unique, Hindu | **INFLUENCE:** Tire Red Fort of Agra: look at the top two cards of your design deck; draw one. |
| HE001 | Samsara | event |  | Festival | **When revealed:** This turn, the REORGANIZATION phase is played before CONFRONTATION if it has not been played yet. |
| HE002 | World Destruction | event |  | Unique, Plague | **When revealed:** Tire all cards in play. |
| HE003 | World Renewal | event |  | Festival | **When revealed:** This turn, the CONFRONTATION phase is played before INFLUENCE if it has not been played yet. |
| HQ001 | Amrita | equipment | Cost 0 · ATK +0 · MAX +1 |  | **INFLUENCE:** Permanently return a removed trait or ability to a character. |
| HQ002 | Kumbha | equipment | Cost 3 · ATK +1 · MAX +1 | Unique, Hindu | Can only be equipped to a God.<br>**INFLUENCE:** Destroy Kumbha: move your Hindu God from your discard pile to your pantheon. |
| HQ003 | Linga | equipment | Cost 1 · ATK +0 · MAX +2 |  | Can only be equipped to mortals.<br>**CONFRONTATION:** Remove 1 POWER from your reserve: gain 1 POWER on this character. |
| HQ004 | Sudarshana Chakra | equipment | Cost 2 · ATK +1 · MAX +1 | Weapon, Unique, Orichalcum | Can only be equipped to a God.<br>**INFLUENCE:** Destroy a drained mortal. |
| HS001 | Akupara | summon | Cost 0 · MAX -2 | Spirit, Unique | **INFLUENCE:** This character can't be targeted by other characters' abilities. |
| HS002 | Hiranyakashipu | summon | Cost 0 · MAX -2 | Spirit, Unique | **INFLUENCE:** Destroy Hiranyakashipu: after the reorganization phase, reveal all oracles and discard events without effect. |
| HS003 | Vetala | summon | Cost 0 · MAX -2 | Spirit, Unique | **CONFRONTATION:** Remove 1 POWER from an enemy character. |
| HS004 | Yakshas | summon | Cost 0 · MAX -2 | Spirit, Unique | **INFLUENCE:** Destroy Yakshas: after the reorganization phase, reveal all oracles. |
| HA001 | Codes | action | Cost 0 |  | **INFLUENCE:** Give the trait SUMMONER to a character permanently. |
| HA002 | Death of Madhu and Kaitabha | action | Cost 1 | Portal, Unique | Your mortal characters cannot be destroyed.<br>**INFLUENCE:** Put this card into play permanently in your pantheon. |
| HA003 | Diwali | action | Cost 1 | Portal, Unique | Your characters in play cannot be controlled by other players.<br>**INFLUENCE:** Put this card into play permanently in your pantheon. |
| HA004 | Hiranyagarbha | action | Cost 0 |  | **INFLUENCE:** Tire your resource: gain 2 POWER on your character. |
| HA005 | Reincarnation | action | Cost 1 |  | **INFLUENCE:** Your character copies the ability of a mortal in your discard pile. |
| HA006 | Song of Sarasvati | action | Cost 1 |  | **CONFRONTATION:** Each player moves one of their characters to the pantheon. |
| HA007 | Surya | action | Cost 0 |  | **CONFRONTATION:** Move a drained character to the battlefield. |

### Mesopotamian / Sumerian (new)

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| MT001 | Esharra | pantheon | Reserve 18 |  | **CONFRONTATION:** Choose one of your characters: it cannot be moved until the next CONFRONTATION phase (it stays on the battlefield). |
| MT002 | Irkalla | pantheon | Reserve 19 |  | **INFLUENCE:** Gain 2 POWER on your character with the trait DEMON, or give it the trait DEMON permanently. |
| MC001 | Enki | character | Cost 8 · ATK 5 · MAX 9 | God, Summoner | **CONFRONTATION:** Move your character from your pantheon to the battlefield; move a character to its pantheon. |
| MC002 | Anu | character | Cost 7 · ATK 4 · MAX 9 | God, Guardian | **CONFRONTATION:** No more characters can be moved to the battlefield. |
| MC003 | Enlil | character | Cost 7 · ATK 4 · MAX 9 | God, Summoner, Air | **INFLUENCE:** Use the ability of a summon in play as if you had it equipped. |
| MC004 | Ereshkigal | character | Cost 6 · ATK 3 · MAX 8 | Goddess, Demon, Queen | **CONFRONTATION:** Remove 1 POWER from all characters on the battlefield. |
| MC005 | Nergal | character | Cost 6 · ATK 3 · MAX 6 | God, Demon | **INFLUENCE:** Give the trait DEMON to a character. |
| MC006 | Tiamat | character | Cost 6 · ATK 3 · MAX 7 | Goddess, Demon, Madman | **CONFRONTATION:** Remove up to 3 POWER from a God. |
| MC007 | Inanna | character | Cost 5 · ATK 3 · MAX 7 | Goddess, Exiled | **CONFRONTATION:** Remove 1 POWER from Inanna: cancel a character's ability. |
| MC008 | Ishtar | character | Cost 5 · ATK 3 · MAX 7 | Goddess, Warrior | **INFLUENCE:** Ready your Sumerian character. |
| MC009 | Ninurta | character | Cost 5 · ATK 2 · MAX 7 | God, Warrior | Can carry two weapons.<br>**CONFRONTATION:** Tire a character with fewer equipment than Ninurta. |
| MC010 | Gilgamesh | character | Cost 4 · ATK 2 · MAX 6 | King, Hero | **INFLUENCE:** Give 2 POWER to Enkidu. |
| MC011 | Lamassu | character | Cost 4 · ATK 2 · MAX 4 | Monster | **CONFRONTATION:** Gain 1 POWER on a mortal character in your oracle. |
| MC012 | Lilith | character | Cost 4 · ATK 2 · MAX 6 | Goddess, Monster, Demon | Costs 2 POWER more for Underworld.<br>**CONFRONTATION:** Remove 2 POWER from a character in a pantheon. |
| MC013 | Marduk | character | Cost 4 · ATK 2 · MAX 6 | God, King, Hero | **CONFRONTATION:** Marduk gains +1 ATTACK permanently. |
| MC014 | Shamash | character | Cost 4 · ATK 2 · MAX 6 | God, Sun | **INFLUENCE:** Gain 1 POWER on a God in your oracle. |
| MC015 | Apkallu | character | Cost 3 · ATK 2 · MAX 5 | Sage | **CONFRONTATION:** Increase the margin of victory by 1. |
| MC016 | Kingu | character | Cost 3 · ATK 1 · MAX 5 | Demon, Monster | Costs 2 POWER more for Underworld.<br>**CONFRONTATION:** Give +1 ATTACK to your characters with the trait MONSTER. |
| MC017 | Sargon | character | Cost 3 · ATK 1 · MAX 5 | King, Emperor, Unique | **INFLUENCE:** Give +1 ATTACK to characters with the trait KING/QUEEN. |
| MC018 | Nabu | character | Cost 2 · ATK 1 · MAX 2 | God | **CONFRONTATION:** Tire a resource. |
| MC019 | Ugallu | character | Cost 2 · ATK 1 · MAX 4 | Creature, Monster | — |
| MC020 | Ashurbanipal | character | Cost 1 · ATK 0 · MAX 2 | King, Summoner | Cannot be destroyed. |
| MC021 | Enkidu | character | Cost 0 · ATK 2 · MAX 1 | Monster | Cannot meditate. |
| MR001 | Cedar Forest | resource | Cost 1 |  | **INFLUENCE:** Tire Cedar Forest: create an oracle with a character from your discard pile. |
| MR002 | Eridu | resource | Cost 1 | Sumerian | Your transfers increase by 1. |
| MR003 | Etemenanki | resource | Cost 2 | Temple | **CONFRONTATION:** Tire Etemenanki: tire a character. |
| MR004 | Hanging Gardens of Babylon | resource | Cost 1 |  | **INFLUENCE:** Tire your character and gain 4 POWER on it. |
| MR005 | Tower of Babel | resource | Cost 3 | Temple, Sumerian, Unique | **INFLUENCE:** Tire Tower of Babel: give the trait DEMON and +3 ATTACK to your character, and destroy it if it returns to the pantheon this turn. |
| MR006 | Ur | resource | Cost 2 | City | **INFLUENCE:** Tire Ur: move your character to the battlefield. |
| ME001 | Descent Into the Underworld | event |  | Plague | **When revealed:** Cancel the abilities of all opposing pantheons. |
| ME002 | Hammurabi | event |  | Festival | **When revealed:** This turn you can use an ability of your mortal twice. |
| ME003 | Libations | event |  | Festival | **When revealed:** This turn, POWER can only be gained on meditating characters. |
| MQ001 | Cloak of Light | equipment | Cost 2 · ATK +0 · MAX +1 | Armor | This character cannot be destroyed. |
| MQ002 | Sharur | equipment | Cost 2 · ATK +1 · MAX +0 | Weapon | **CONFRONTATION:** Choose a character: it doesn't return to the pantheon at the end of the battle. |
| MQ003 | Tablet of Destinies | equipment | Cost 3 · ATK +2 · MAX +2 | Unique, Sumerian | This character has the traits GOD, DEMON, SUMMONER, KING and SEER. |
| MS001 | Anzu | summon | Cost 0 · MAX -2 | Legend, Unique | **INFLUENCE:** Give +1 ATTACK and +1 POWER to your MONSTER character. |
| MS002 | Consecrated Statue | summon | Cost 0 · MAX -1 | Legend, Unique | **INFLUENCE:** Destroy Consecrated Statue: destroy a summon. |
| MS003 | Etana and the Eagle | summon | Cost 0 · MAX -1 | Legend, Unique | **INFLUENCE:** Choose a character: it can't meditate this turn. |
| MS004 | Mushussu | summon | Cost 0 · MAX -1 | Legend, Unique | **INFLUENCE:** Destroy a PORTAL. |
| MA001 | Flight of Adapa | action | Cost 1 |  | **INFLUENCE:** Tire a character with more ATTACK than MAX POWER. |
| MA002 | Ishtar's Gaze | action | Cost 0 |  | **INFLUENCE:** Reduce by 1 POWER the assignment cost of the next two characters assigned. |
| MA003 | Ishtar's Healing | action | Cost 1 | Portal, Unique | If you put into play in the same turn a God, a mortal, a weapon and a summon, gain 10 POWER.<br>**INFLUENCE:** Put this card into play permanently in your pantheon. |
| MA004 | Lion Hunt | action | Cost 1 |  | **CONFRONTATION:** Destroy a character with 0 MAX POWER in a pantheon. |
| MA005 | Nergal's Plague | action | Cost 0 |  | **INFLUENCE:** Each player must tire a character or resource in their pantheon. |
| MA006 | Pazuzu and Lamashtu | action | Cost 1 |  | **CONFRONTATION:** Move your character to the pantheon: tire an enemy character. |
| MA007 | Rebellion of the Igigi | action | Cost 0 |  | **CONFRONTATION:** Give -2 MAX POWER permanently to two characters of different mythologies. |
| MA008 | The Great Gathering | action | Cost 2 | Battle | **CONFRONTATION:** Change this confrontation's resolution to the one in the rulebook. |
| MA009 | Umu | action | Cost 2 | Environment | **CONFRONTATION:** Tire all equipment on the battlefield. |

### Native American (new)

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| TT001 | Adlivun | pantheon | Reserve 18 |  | **CONFRONTATION:** Choose your character: its ATTACK counts even if it is drained. |
| TT002 | The Celestial Island | pantheon | Reserve 19 |  | **CONFRONTATION:** Create a character (Spirit 2 ATTACK / 0 cost / 2 MAX POWER / 1 POWER). Destroy it at the end of CONFRONTATION. |
| TC001 | Sedna | character | Cost 8 · ATK 5 · MAX 9 | Goddess, Water | **CONFRONTATION:** Drain your character with at least 1 POWER: drain an enemy character. |
| TC002 | Ataensic | character | Cost 7 · ATK 4 · MAX 9 | Goddess, Summoner, Air | **CONFRONTATION:** Give -2 ATTACK to an enemy character. |
| TC003 | Tawiskaron | character | Cost 7 · ATK 4 · MAX 9 | God, Demon, Moon | **CONFRONTATION:** Destroy your mortal: create a character (Spirit 3 ATTACK / 0 cost / 0 MAX POWER / 1 POWER) on the battlefield. |
| TC004 | Hahgwehdiyu | character | Cost 6 · ATK 3 · MAX 8 | God, Sun, Spirit | **CONFRONTATION:** Give +1 ATTACK to your SPIRIT characters. |
| TC005 | The Creator | character | Cost 6 · ATK 3 · MAX 8 | God, Summoner, Spirit | **CONFRONTATION:** Destroy X of your characters with the trait SPIRIT: gain 2 POWER for each character destroyed this way. |
| TC006 | Heno | character | Cost 5 · ATK 3 · MAX 7 | God, Thunder | **CONFRONTATION:** Tire an enemy character. |
| TC007 | Ya-O-Gah, the Bear | character | Cost 5 · ATK 3 · MAX 6 | Spirit, Creature, Air | **CONFRONTATION:** Drain an enemy mortal. |
| TC008 | Crazy Horse | character | Cost 4 · ATK 2 · MAX 6 | Chief, Warrior | **INFLUENCE:** Move your WARRIOR to the battlefield. |
| TC009 | Da-Jo-Ji, the Panther | character | Cost 4 · ATK 2 · MAX 6 | Spirit, Air | **CONFRONTATION:** Choose a card in play: it doesn't ready during the next REORGANIZATION. |
| TC010 | Gaoh | character | Cost 4 · ATK 2 · MAX 6 | Giant, Air | **INFLUENCE:** Your character gains the trait SPIRIT; if it is Native, permanently. |
| TC011 | Jogaoh | character | Cost 4 · ATK 2 · MAX 4 | Creature | **INFLUENCE:** Create a character (Spirit 0 ATTACK / 0 cost / 2 MAX POWER / 0 POWER). |
| TC012 | Manitou | character | Cost 4 · ATK 2 · MAX 6 | Spirit | **INFLUENCE:** Move your SPIRIT character to the battlefield. |
| TC013 | Ga-Gaah, the Crow | character | Cost 3 · ATK 1 · MAX 5 | Spirit | **INFLUENCE:** A resource in your oracle gains 1 POWER. |
| TC014 | Gendewitha | character | Cost 3 · ATK 1 · MAX 5 | Summoner | **INFLUENCE:** Tire your WARRIOR: give -2 ATTACK to an enemy character. |
| TC015 | Neoga, the Deer | character | Cost 3 · ATK 1 · MAX 5 | Spirit, Air | **INFLUENCE:** Gain 2 POWER on your SPIRIT character. |
| TC016 | Oskeha, the Ferret | character | Cost 3 · ATK 1 · MAX 5 | Spirit | **CONFRONTATION:** Give -1 ATTACK to an enemy character. |
| TC017 | Walking Bear | character | Cost 3 · ATK 3 · MAX 3 | Warrior, Summoner, Shaman | **INFLUENCE:** Choose your WARRIOR: its ATTACK counts even if it is drained. |
| TC018 | Hiawatha | character | Cost 2 · ATK 1 · MAX 2 | Shaman, Summoner | **CONFRONTATION:** Gain 1 POWER on your god in an oracle. |
| TC019 | Sitting Bull | character | Cost 2 · ATK 1 · MAX 2 | Chief, Warrior | — |
| TC020 | Sosondowah | character | Cost 2 · ATK 1 · MAX 2 | Warrior, Hunter | **INFLUENCE:** Move this character to the battlefield. |
| TC021 | Wendigo | character | Cost 1 · ATK 0 · MAX 2 | Summoner, Seer | **INFLUENCE:** Copy the ATTACK of your SPIRIT character. |
| TR001 | Kwakwaka'Wakw | resource | Cost 3 | Unique, Native | **CONFRONTATION:** Create a character (Spirit 2 ATTACK / 0 cost / 2 MAX POWER / 2 POWER). |
| TR002 | Longhouse | resource | Cost 1 |  | **INFLUENCE:** Destroy your SPIRIT character: gain POWER equal to its ATTACK. |
| TR003 | The Great Apple Tree | resource | Cost 1 |  | **INFLUENCE:** Tire The Great Apple Tree: your character of your mythology gains 1 POWER. |
| TR004 | Tipi | resource | Cost 2 |  | **INFLUENCE:** Your characters on the battlefield gain 1 POWER. |
| TE001 | Peace Pipe Rite | event |  |  | **When revealed:** This turn, characters cannot be assigned if their controller has less than 2 POWER in their reserve. |
| TE002 | Scalping Rite | event |  |  | **When revealed:** Move a character to the battlefield. |
| TE003 | Tribal Dance | event |  |  | **When revealed:** You become the starting player, or your transfer increases by 1. |
| TQ001 | Peace Pipe | equipment | Cost 2 · ATK +0 · MAX +1 | Unique, Native | **INFLUENCE:** Choose a ready character of each player: they can't be assigned this turn. |
| TQ002 | Scalping Knife | equipment | Cost 2 · ATK +1 · MAX +1 | Weapon | **CONFRONTATION:** Give -1 MAX POWER permanently to an enemy character. |
| TQ003 | Tomahawk | equipment | Cost 1 · ATK +1 · MAX +1 | Weapon | Can only be equipped to a WARRIOR. |
| TQ004 | Votive Axe | equipment | Cost 2 · ATK +1 · MAX +0 | Weapon | **CONFRONTATION:** Choose a character: it can't gain POWER this turn. |
| TS001 | Agrimony | summon | Cost 0 · MAX -1 | Unique | **CONFRONTATION:** Remove all ATTACK bonuses and penalties from a character. |
| TS002 | Algonquin Tailoring | summon | Cost 0 · MAX -1 | Unique | **INFLUENCE:** Move one of your equipments between two of your characters, ignoring its cost. (You must follow the equipping rules.) |
| TS003 | Bone Ornaments | summon | Cost 0 · MAX -1 | Unique | **INFLUENCE:** Your SPIRIT character gains 1 POWER. |
| TS004 | Oyandone | summon | Cost 0 · MAX -1 | Unique | **INFLUENCE:** Your character permanently gains the trait SPIRIT. |
| TA001 | Flight of the Eagle | action | Cost 0 |  | **INFLUENCE:** Each player must move a character to the battlefield. |
| TA002 | Ghost Dance | action | Cost 0 |  | **CONFRONTATION:** Tire all characters in the opposing pantheon. |
| TA003 | Hiawatha and Deganawidah | action | Cost 0 |  | **CONFRONTATION:** Give +1 ATTACK to your character for each different mythology your opponent has in play. |
| TA004 | Rite of Passage | action | Cost 0 |  | **INFLUENCE:** Destroy your SPIRIT character: move a mortal WARRIOR from your discard pile to your pantheon. |
| TA005 | Shaman's Visions | action | Cost 1 |  | **CONFRONTATION:** Choose a card in play: it doesn't ready during the next REORGANIZATION. |
| TA006 | The Turtle's Back | action | Cost 0 |  | **INFLUENCE:** Name Action or Equipment: look at the top card of a player's design deck; if it is of the named type, discard it. |
| TA007 | The Twelve Years | action | Cost 0 |  | **INFLUENCE:** Remove 1 POWER from your character: permanently give +1 ATTACK and the trait WARRIOR to that character. |
| TA008 | The Underworld | action | Cost 0 |  | **INFLUENCE:** Each player must discard the top card of one of their oracles. |

### Vodou (new)

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| VT001 | City of Kapko | pantheon | Reserve 17 |  | **INFLUENCE:** Move a card from an opponent's discard pile to your exile: gain 1 POWER. |
| VT002 | The Crossroads | pantheon | Reserve 18 |  | **INFLUENCE:** Put a voodoo counter on an enemy character. |
| VC001 | Ghede | character | Cost 8 · ATK 5 · MAX 9 | God, Death | **CONFRONTATION:** Remove two voodoo counters from a character: destroy that character. |
| VC002 | Damballa Wedo | character | Cost 7 · ATK 4 · MAX 9 | God, Thunder | **CONFRONTATION:** Tire up to two characters with at least one voodoo counter. |
| VC003 | Erzulie Freda | character | Cost 7 · ATK 4 · MAX 9 | Goddess, Summoner | **CONFRONTATION:** Put two voodoo counters on an enemy character. |
| VC004 | Papa Legba | character | Cost 6 · ATK 3 · MAX 8 | God, Demon, Summoner | **CONFRONTATION:** Destroy your mortal: gain POWER equal to its cost in your reserve or in your oracle. |
| VC005 | Agwe | character | Cost 5 · ATK 3 · MAX 7 | God, Water | **INFLUENCE:** Remove a voodoo counter from a character: move it to the battlefield. |
| VC006 | Ayizan | character | Cost 5 · ATK 2 · MAX 7 | Goddess, Demon | **CONFRONTATION:** Gain 1 POWER for each event in your exile. |
| VC007 | Baron Samedi | character | Cost 5 · ATK 3 · MAX 7 | God, Death | **INFLUENCE:** Gain 1 POWER for each character in your exile. |
| VC008 | Maman Brigitte | character | Cost 5 · ATK 3 · MAX 7 | Goddess, Summoner, Death | **CONFRONTATION:** Move a character from your exile to your pantheon. |
| VC009 | Agaou | character | Cost 4 · ATK 2 · MAX 6 | God, Creature | **CONFRONTATION:** Move a drained mortal to your exile. |
| VC010 | Don Pedro | character | Cost 4 · ATK 2 · MAX 6 | Loa | **CONFRONTATION:** Remove a voodoo counter: your God in your oracle gains 2 POWER. |
| VC011 | Jerez Hougan | character | Cost 4 · ATK 2 · MAX 6 | Summoner | **INFLUENCE:** Put a card from a discard pile into your exile. |
| VC012 | Joseph Danger | character | Cost 4 · ATK 2 · MAX 4 | Demon | **INFLUENCE:** Move a voodoo counter from one character to another. |
| VC013 | Filomez | character | Cost 3 · ATK 1 · MAX 3 | Summoner | **CONFRONTATION:** Give -1 ATTACK to an enemy character. |
| VC014 | Lenglensou | character | Cost 3 · ATK 1 · MAX 3 | Loa | **CONFRONTATION:** Tire a character with at least one voodoo counter. |
| VC015 | Mambo | character | Cost 3 · ATK 1 · MAX 5 | Summoner | **INFLUENCE:** Gain 1 POWER for each resource in your exile. |
| VC016 | Ogoun | character | Cost 3 · ATK 1 · MAX 5 | God, Warrior | **INFLUENCE:** Remove a voodoo counter: give +2 ATTACK and 1 POWER to Ogoun. |
| VC017 | Belie Belcan | character | Cost 2 · ATK 1 · MAX 2 | God | **CONFRONTATION:** Give +1 ATTACK to Belie Belcan for each Demon in the enemy army. |
| VC018 | Invocante | character | Cost 1 · ATK 0 · MAX 0 |  | **INFLUENCE:** Destroy Invocante: move a mortal from your exile to your pantheon. |
| VC019 | Clermeriz | character | Cost 0 · ATK 0 · MAX 2 | Summoner | — |
| VC020 | Jean Zombie | character | Cost 0 · ATK 2 · MAX 0 | Monster | — |
| VR001 | Papa Legba's House | resource | Cost 3 | Unique, Voodoo | **CONFRONTATION:** Choose a character with at least 4 voodoo counters and destroy them; take control of that character and return it at the end of CONFRONTATION. |
| VR002 | Summoning Circle | resource | Cost 2 |  | **CONFRONTATION:** Put a card from a discard pile into its controller's exile. |
| VR003 | The Cemetery | resource | Cost 2 |  | **INFLUENCE:** Put a voodoo counter on a character. |
| VE001 | Sale of the Soul | event |  |  | **When revealed:** Give +2 ATTACK and 2 POWER to your character; if it is assigned, destroy it at the end of this turn. |
| VE002 | Soul Transfer | event |  |  | **When revealed:** Your character becomes an exact copy of an enemy character. |
| VE003 | Transformation Into Gros-Bon-Ange | event |  | Plague | **When revealed:** CONFRONTATION actions have an additional cost of discarding a card. |
| VQ001 | Djakou | equipment | Cost 1 · ATK +0 · MAX +1 |  | **INFLUENCE:** Actions that target this character cost 1 POWER more. |
| VQ002 | Gris-Gris | equipment | Cost 2 · ATK +0 · MAX +0 | Amulet | **INFLUENCE:** Destroy Gris-Gris: other players can't remove POWER from your reserve during this phase. |
| VQ003 | Ritual Dagger | equipment | Cost 2 · ATK +1 · MAX +0 | Weapon | **INFLUENCE:** Pay the POWER cost of your next INFLUENCE action from this character's POWER. |
| VQ004 | The Grimoire | equipment | Cost 2 · ATK +0 · MAX +1 | Book | **INFLUENCE:** Put a card from a discard pile into your exile. |
| VS001 | Offerings | summon | Cost 0 · MAX -2 | Unique | **INFLUENCE:** Destroy Offerings: immediately use an ability of an enemy character or resource as if it were yours. |
| VS002 | Soul Binding | summon | Cost 0 · MAX -1 | Unique | **CONFRONTATION:** Move an enemy character to the battlefield. |
| VS003 | Voodoo Veve | summon | Cost 0 · MAX -1 | Unique | **INFLUENCE:** Put a voodoo counter on an enemy character. |
| VA001 | Bodily Weakness | action | Cost 1 |  | **CONFRONTATION:** Give -1 ATTACK to a character for each voodoo counter it has equipped. |
| VA002 | Body Control | action | Cost 1 |  | **CONFRONTATION:** Remove 1 voodoo counter from a character: immediately use its ability as if it were yours. |
| VA003 | Call of the Zombie | action | Cost 0 |  | **INFLUENCE:** Choose a character: it doesn't ready until the next REORGANIZATION. |
| VA004 | Denial of Will | action | Cost 1 |  | **INFLUENCE:** Choose a character with at least 2 voodoo counters: tire it at the end of INFLUENCE. |
| VA005 | Gros-Bon-Ange | action | Cost 1 |  | **INFLUENCE:** The player who wins the next CONFRONTATION permanently increases their transfers by 1. |
| VA006 | Kalfu's Smile | action | Cost 1 |  | **CONFRONTATION:** Give +1 ATTACK to your character for each character in play with at least 1 voodoo counter. |
| VA007 | Sogbo and Bade | action | Cost 0 |  | **INFLUENCE:** Tire your character: put 2 voodoo counters on a character. |
| VA008 | Ti-Bon-Ange | action | Cost 1 |  | **CONFRONTATION:** Remove 2 POWER from an enemy character. |
| VA009 | Yoruba Tradition | action | Cost 0 | News | Characters that enter play from this oracle enter with a voodoo counter.<br>**INFLUENCE:** Put this card on an oracle permanently. |

### Gray (no mythology)

| ID | Name | Type | Stats | Traits | Text |
|---|---|---|---|---|---|
| XT003 | Transylvania | pantheon | Reserve 18 |  | **INFLUENCE:** Ready your character with the trait MONSTER. |
| XC008 | Artedil | character | Cost 4 · ATK 2 · MAX 6 | Atlantean, Warrior | **CONFRONTATION:** Change this confrontation's resolution to the one in the rulebook. |
| XC009 | Franky | character | Cost 4 · ATK 4 · MAX 4 | Monster | Enters play tired. |
| XC010 | Mummy | character | Cost 4 · ATK 2 · MAX 6 | Monster | Cannot be destroyed. |
| XC011 | Vladimir | character | Cost 3 · ATK 1 · MAX 5 | Monster | **CONFRONTATION:** Remove 1 POWER from an enemy character: gain 1 POWER on Vladimir. |
| XC012 | Garou | character | Cost 1 · ATK 1 · MAX 3 | Monster | Garou has +1 ATTACK if the starting player does not control it. |
| XC013 | M | character | Cost 1 · ATK 0 · MAX 2 | Unique, Master Of The Order | **INFLUENCE:** Ready your character with the trait DEMON. |
| XC014 | Pak | character | Cost 1 · ATK 0 · MAX 2 | Monk, Unique | **INFLUENCE:** Gain 1 POWER on your GREAT OLD ONE in an oracle. |
| XC015 | Trisha | character | Cost 0 · ATK 0 · MAX 2 | Summoner | **INFLUENCE:** Destroy a NEWS card. |
| XR005 | Pyramids In Antarctica | resource | Cost 1 |  | **INFLUENCE:** Gain 2 POWER on your character without mythology. |
| XE002 | Collateral Damage | event |  |  | **When revealed:** Give -2 MAX POWER to all characters until end of turn. |
| XE003 | Tactical Advantage | event |  | Unique | **When revealed:** All players gain 5 POWER; the God of Gods victory condition is permanently increased by 5 POWER. |
| XE004 | Treason In the Ranks | event |  |  | **When revealed:** All players discard a card. |
| XE005 | Words of Happiness | event |  | Festival | **When revealed:** Gain 4 POWER split among any number of your characters in the pantheon. |
| XA001 | Cerberus's Watch | action | Cost 0 | News | Increases by 1 POWER the cost of resources and characters in this oracle.<br>**INFLUENCE:** Put this card into play permanently on an oracle. |
| XA002 | Creation | action | Cost 0 |  | **CONFRONTATION:** Create a character (0 ATTACK / 0 cost / 1 MAX POWER) with the trait MONSTER in the pantheon. |
| XA003 | Ecstasy | action | Cost 0 |  | **INFLUENCE:** Gain 2 POWER on your character; destroy it at the end of the turn. |
| XA004 | Kelpie Sighting | action | Cost 0 | News | Events revealed in this oracle are discarded without effect.<br>**INFLUENCE:** Put this card into play permanently on an oracle. |
| XA005 | King of Death | action | Cost 1 |  | **CONFRONTATION:** Permanently remove all ATTACK bonuses from a character. |
| XA006 | Maneki Neko | action | Cost 1 | Unique | **INFLUENCE:** Search your design deck for a PORTAL and put it into your hand. Shuffle the rest of the design deck. |

## Skipped duplicates

Eye of the Sun (IMG_3018), Pyramid Mazes (IMG_3018), Invasion (IMG_3018), Eclipse (IMG_3018), Tir Na Nog (IMG_3018), Volgdanu (IMG_3018), Camelot (IMG_3018), Dagda (IMG_3018), Belenus (IMG_3018), Enlil (IMG_3024), Anu (IMG_3024), Nergal (IMG_3024), Tiamat (IMG_3024), Inanna (IMG_3025), Jason (IMG_3033), Amenhotep Iii (IMG_3035), Charles Dexter Ward (IMG_3036), Franky (IMG_3036), Pak (IMG_3036), World Destruction (IMG_3037), Descent Into the Underworld (IMG_3038), Tribal Dance (IMG_3038), Hanging Gardens of Babylon (IMG_3040), Sharur (IMG_3044), Sharur (IMG_3045), Cloak of Light (IMG_3045), The Grimoire (IMG_3045), Hiranyakashipu (IMG_3046), Hiranyakashipu (IMG_3047), Hiranyagarbha (IMG_3051), The Underworld (IMG_3052), Flight of the Eagle (IMG_3052), Rite of Passage (IMG_3052), Ghost Dance (IMG_3053), Call of the Zombie (IMG_3053), Song of Sarasvati (IMG_3054), Death of Madhu and Kaitabha (IMG_3055), Song of Sarasvati (IMG_3055), Pazuzu and Lamashtu (IMG_3056), Gros-Bon-Ange (IMG_3057), Bodily Weakness (IMG_3057), Jormungandr (IMG_3057)
