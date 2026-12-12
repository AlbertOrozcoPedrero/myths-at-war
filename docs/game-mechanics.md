# Myths at War — Game Mechanics

A turn-based, 1-vs-1 card game where mythologies fight. Each player leads a pantheon (Norse, Japanese, Egyptian, Aztec, Greek, Cthulhu, Celtic, Hindu, Sumerian, Native, Voodoo…) and tries to drain the opponent's POWER.

This document is the rules spec the engine (pure TypeScript `applyAction` reducer in `src/engine/`) implements. Every number in it lives in `src/config.ts`.

---

## 1. Core concepts

| Term | Meaning |
|---|---|
| **POWER** | The single resource. It lives in the **central reserve** (your life total and bank) and on cards (characters carry POWER; cards in oracles collect it). |
| **Central reserve** | The POWER pool of your pantheon. It starts at the value printed on your pantheon card. If it reaches **0** after a battle, you lose. |
| **Pantheon card** | Defines your mythology, your starting reserve and a pantheon ability (usable once per turn). |
| **Oracles** | Your gods deck is split into 4 face-down piles. Each turn you reveal the top card of each one and put POWER on revealed cards to bring them into play. |
| **Pantheon (zone)** | Your cards in play: characters and resources. |
| **Battlefield** | Where assigned characters fight each turn. |
| **Ready / Tired** | Tired cards are turned sideways. They can't be assigned to battle or use abilities (unless a card says so). Everything readies at the end of the turn. Tiring can only choose a ready card and readying only a tired one, as a cost or an effect (the user, 2026-12-11), so card texts never need to say "ready" or "tired" for it. |

### Card kinds

**Gods deck** (20 cards, dealt into the oracles):
- **Characters**: have STRENGTH, MAX POWER and COST. Traits include GOD, MORTAL, WARRIOR, SUMMONER, DEMON…
- **Resources**: permanents with abilities.
- **Events**: resolve when revealed in an oracle.

**Design deck** (30 cards; your hand is drawn from it):
- **Design cards** (played from the hand): INFLUENCE design cards are played in the influence phase, CONFRONTATION design cards in battle, and BATTLE design cards change the battle resolution. (The code calls this card kind `action`.)
- **Action:** anything a player does on their turn: play a design card, use an ability, meditate, equip, assign. **Passing is not an action.**
- **Equipment**: attached to a character. Weapons and armor change STRENGTH and MAX POWER.
- **Summons**: equipment that only SUMMONER characters can carry.

### Character stats

- **A character's own numbers vs its equipment's** *(the user, 2026-12-11)*: a character's **own** STRENGTH and MAX POWER are the printed ones plus every effect on it, permanent or until end of turn (a summon's ability that says "+1 MAX POWER permanently", Huitzilopochtli's 100,000 copying an enemy's, Theseus, auras…). The + and − printed on its equipment and summons are kept apart. **Every comparison and every "its STRENGTH / MAX POWER" a card reads uses the own numbers**: "less MAX POWER", "the same MAX POWER" (Death of the Firstborn), "MAX POWER ≤ the margin" (The Fall of Baldr), "STRENGTH higher than its MAX POWER", copies (Huitzilopochtli's 100,000, copying STRENGTH), swaps, "gain POWER equal to its MAX POWER", "more than half its MAX POWER", and how far "can't go below 0" lets a penalty go. The equipment's + and − count only **in battle** (STRENGTH), for the **POWER cap** (POWER drops to own MAX POWER + equipment's at the end of the turn, and "fill to MAX POWER" fills to it) and for the **equip check** (MAX POWER can't go below 0). A copy takes the enemy's own number, without its equipment. Example: Coatlicue (MAX 9) with Huitzilopochtli's 100,000 (0), Death of the Firstborn (−1) and Berkana (−2) copies Eir (6): her own MAX POWER is 6 (her POWER cap 3); destroying her with Death of the Firstborn makes the opponent destroy a character whose own MAX POWER is 6, whatever its equipment adds. **A destroyed character keeps its own numbers until the end of the turn** (`lastKnown`), so a card that compares with it after destroying it (as a cost) still sees them, the copied 6 included.
- **STRENGTH**: what it adds to its army in battle. It can't go below 0. The printed Spanish cards call it F (Fuerza); it was called ATTACK here until 2026-12-11 (the user renamed it), and the code still calls it `attack`.
- **POWER / MAX POWER**: the POWER the character carries, and its cap. POWER above MAX is trimmed at the end of the turn. A character with 0 POWER adds nothing in battle.
- **COST**: the POWER a card needs on it, in its oracle, to enter the pantheon.

---

## 2. Decks and deck building

- **Gods deck:** 20 cards. **Design deck:** 30 cards.
- **Copies:** at most 2 copies of a card; **UNIQUE** cards are limited to 1 per deck. **GOD** and **GODDESS** cards count as UNIQUE here (1 copy each).
- **BATTLE cards:** at most 2 per deck in total, whatever their names.
- **Eras:** only cards from **2 consecutive ERAS** (I+II, II+III…).
- **Mythology:** any card can go in any deck, unless it names a mythology as a trait (e.g. NORSE on Mjolnir). Then it needs a pantheon of that mythology.
- **Foreign characters:** a character from a different mythology than your pantheon **loses 1 POWER** when it moves from an oracle to your pantheon.
  - **Gray** cards (no mythology) are foreign everywhere.
  - On a gray pantheon, every character is foreign.

### Card ids and catalog order (the user, 2026-12-11)

Every card has two ids (rules and code in `src/data/catalogOrder.ts`):

- **Internal id** (`id` in `src/data/cards.json`, e.g. `odin`, `freyas_spell`): permanent; abilities (`src/data/abilities/`), prebuilt decks, saved decks, favorites, deck codes and art files (`assets/cards/<id>.jpg`) all use it. A new card takes its name in snake_case (with `_2` if that is taken) and keeps it forever, even if the name is later corrected. An older printing replaced by a newer one stays in the JSON as `<id>_first_print` with `supersededBy` and is not in the game.
- **Catalog code** (`code`, e.g. **NC0001**): mythology letter + type letter + 4 digits, counted from 0001 within each mythology + type, in catalog order. Codes are regenerated with `npm run renumber` (`scripts/cards/renumber.mjs`) every time cards are added; it also re-sorts `cards.json` and writes `scripts/cards/card-index.md`. A test fails while they are stale. Never store a code.
- **Catalog order:** era (I, II…), then mythology (Norse, Japanese, Greek, Egyptian, Aztec, Cthulhu, Celtic, Hindu, Sumerian, Native, Voodoo, gray, neutral), then:
  1. pantheons, in the order they already had (new ones after them, by name);
  2. gods deck: characters (gods, i.e. GOD or GODDESS, before mortals; then higher cost, higher STRENGTH, name), resources (lower cost, then name), events (name);
  3. design deck: actions (lower cost, then name), equipment (higher cost, STRENGTH, MAX POWER, then name), summons (higher MAX POWER first, so -1 before -2, then name).
- Decks, favorites and deck codes saved before 2026-12-11 used the old catalog codes (NC001…) and were dropped; deck codes now start with `MAW2` (a `MAW1` code says it is from an older version).

---

## 3. Setup

1. Each player takes their pantheon card. The central reserve starts at its printed value (e.g. Asgard 18, Takamagahara 18).
2. Each player deals their shuffled gods deck round-robin into **4 face-down oracles** (5 cards each).
3. Each player draws **5 cards** from their design deck.
4. **Who starts — the POWER offer:**
   - Both players secretly offer **1–4 POWER**. Each offer is **added to the opponent's reserve**.
   - The higher offer **chooses to play first or second**.
   - On a tie, the pantheon with the higher starting reserve plays first. If that is also tied, the first player is random (seeded RNG).

---

## 4. Turn structure

Each turn has an **active player**. The roles swap every turn. *(Confirmed 2026-12-05.)*

A turn is **five phases and the End of turn**:

1. **Distribution** (the engine calls it `oracle`)
2. **Influence**
3. **Confrontation**, in three parts: **Assignment**, the battle actions, then **Resolution**. Assignment is part of Confrontation: a card that moves CONFRONTATION moves Assignment with it.
4. **Reorganization**
5. **End of turn**: always last and **not a phase**, so no card can move it.

Some cards change the order for one turn (`turnOrder` in the engine, `src/engine/phases.ts`): World Renewal plays Confrontation before Influence, Samsara plays Reorganization before Confrontation, Ganesha plays Distribution after Confrontation next turn. "If it has not been played yet": a phase that was already played this turn doesn't move.

### Phase 1 — Distribution (reveal your oracles, then place POWER)

The active player goes first, then the opponent. Each player does three steps:

1. **Reveal.** Flip the top face-down card of each oracle, left to right, one at a time.
   - An oracle whose top card is already face-up (waiting from an earlier turn) reveals nothing; that card can receive more POWER this turn.
   - An **event** stays face-up in its oracle and resolves right away (its owner makes any choices). It then goes to the owner's **gods discard**.
   - That oracle reveals nothing more this turn; the reveal moves on to the next oracle.
   - Events that say "after revealing your oracles" (e.g. Northern Lights, Peret) wait until every oracle is revealed, then resolve.
   - **Oracle discard (once a turn):** after the reveal (including events that wait for "after revealing your oracles"), at any moment of your Distribution (before or after moving POWER), you may send one face-up card with no POWER on it from one of your oracles to your gods discard. The card under it stays face-down until your next reveal. *(Changed by the user: it used to be allowed only before your first POWER move.)*
2. **Distribute.** Move POWER from your central reserve onto revealed oracle cards. Each 1 POWER moved costs 1 MOVE of the turn's allowance.

   | Turn | Active player | Other player |
   |---|---|---|
   | 1 | 1 move | 2 moves |
   | 2 | 3 moves | 4 moves |
   | 3+ | 5 moves | 5 moves |

   Moves can be undone (RESET) until you confirm.
3. **Confirm.** Every revealed card whose POWER ≥ its COST enters your pantheon, **keeping its POWER**. Resources lose their POWER. Foreign characters lose 1.
   - A card that doesn't reach its COST **stays face-up in its oracle and keeps its POWER** for later turns.

### Phase 2 — Influence

Players act in **alternating mode** (the default): one action each, back and forth; **two passes in a row end the phase**. An optional sequential mode lets the active player do everything first, then the opponent.

Possible actions (passing ends nothing by itself and is not an action):
- **Meditate:** tire one of your characters to give it **+2 POWER**. A character can meditate again if something readies it.
- **Play an INFLUENCE design card:** paid from your **central reserve**.
- **Equip** equipment or a summon on a character: **paid with that character's POWER**.
  - Limits per character: one WEAPON and one ARMOR; other objects are unlimited. Summons only go on SUMMONERs.
  - "Gods only" items only go on GODs. MAX POWER can't go below 0: you can't equip something (e.g. a summon with negative MAX POWER) that would take it below 0. Howard counts as having +3 MAX POWER for summons.
  - Some cards reduce costs (e.g. Mjolnir is cheaper for Thor).
- **Use abilities** of cards in play, and the **pantheon ability** (free, once per turn).

### Phase 3a — Assignment (first part of Confrontation)

- Players choose which characters go to the **battlefield**. Assignments alternate; two passes in a row end the phase.
- **Fast assign** (a game option in Settings, the user's design 2026-12-11; online, the host's choice): both players assign at the same time, as many characters as they want, without taking turns, then each passes **once**. Neither sees the other's picks until both have passed; then every fighter moves to the battlefield together. A player who has passed can't assign any more. Costs and abilities triggered by assigning work as usual.
- At the end, every assigned character that is **ready and has POWER** moves to the battlefield **paying 1 POWER** (from itself).
- Tired characters can't be assigned.

### Phase 3b — Confrontation

- Players alternate playing **CONFRONTATION design cards** and abilities. Two passes in a row end the phase.
- A CONFRONTATION design card is **played and paid by one of your characters in battle**, with its own POWER. That character is also its target unless the card says otherwise, so it must be a valid target (Runic Power, "gain 2 POWER on your God", must be paid by a God). A cost-0 CONFRONTATION design card still needs one of your characters in battle to play it.
- **ENVIRONMENT** CONFRONTATION design cards don't target the payer: their cost can be split between your characters in battle (cost 2 = 2 from one character, or 1 + 1 from two).
- A card that moves one of your characters from the pantheon to the battlefield (e.g. Reinforce the Lines) can be paid by that character. The move itself is free and the character fights.
- **BATTLE design cards** replace this turn's resolution rule; if several are played, the last one applies. The replaced rule includes the normal margin loss: with The Fall of Baldr, the loser's reserve loses nothing; the BATTLE card's effect happens instead. The new rule is applied by the **battle winner**, whoever played the card (The Fall of Baldr can backfire: the winner destroys one of the loser's characters in play with MAX POWER ≤ the margin). On a tie, nothing happens.

### Phase 3c — Resolution (end of Confrontation)

1. **Army STRENGTH** is the sum of the STRENGTH of each fighter, except:
   - A fighter with **0 POWER adds nothing**.
   - A **tired** fighter adds **half** its STRENGTH (rounded down).
2. The higher total wins. The **loser's central reserve loses the difference** (margin of victory), stopping at 0. A reserve can never go below 0. On a tie, nothing happens. Effects that change the margin (Apkallu, Tristan, Scroll of the Titans) stop at 0, which counts as a tie: the winner never flips (the user, 2026-12-10).
3. Some cards change the resolution (battle modes), e.g.:
   - destroy an enemy character with MAX POWER ≤ the margin (The Fall of Baldr);
   - steal POWER or a resource equal to the margin;
   - silence the losing pantheon.

### Phase 4 — Reorganization

1. Everything returns from the battlefield to the pantheon and **readies**.
2. Characters drop to their MAX POWER.
3. Empty oracles disappear (NEWS cards on them are discarded).
4. Both players **draw 1** from the design deck. An empty deck skips the draw.
5. **Hand limit 7** (`config.handLimit`): after the draw, a player with more than 7 cards discards down to 7, choosing which. *(Confirmed.)*

### End of turn (always last, not a phase)

1. "Until end of turn" effects end; cards to be destroyed at the end of the turn are destroyed. Turn-limited uses reset.
2. **GOD OF GODS** is checked.
3. The other player becomes the active player and the next turn starts.

**Samsara** *(confirmed)*: Reorganization is played before Confrontation (so before Assignment): everyone readies and draws, then characters are assigned and fight normally. After the battle there is **no second Reorganization**: the fighters stay on the battlefield, tired if they were, into the next turn. "Until end of turn" effects last through the battle, since they end at the End of turn, not in Reorganization.

---

## 5. Winning

- **Reserve empty:** a player whose central reserve is **0 after resolution** loses. If both reach 0, the game is a draw.
- **GOD OF GODS:** at the End of turn, a player with **30 or more POWER** in their central reserve wins, as long as the reserves aren't tied. If both have 30 or more, the higher one wins.

---

## 6. Ability rules

- **Uses:** each ability can be used **once per turn** unless it says otherwise.
- **Tired cards:** they can't use abilities unless the ability says so.
- **Taking a move back** (the user, 2026-12-11): a player who plays a card or uses an ability can **Cancel** it while making its choices, not only its costs: after paying (Mitsudomoe: your character paid and gained POWER), while picking its targets or splitting POWER. Cancelling puts the game back exactly as it was before the move (the card back in hand, the use not spent). It can't be taken back once something hidden came out (a card drawn, discarded, revealed or shuffled) or the opponent made a choice for it; from then on it goes on. Engine: `begin()` keeps a copy of the game (`Resolving.undo`), `canTakeBack()` checks it, `cancelAbility()` restores it; the online guest never gets the copy (it holds both hands).
- **CONFRONTATION abilities of characters** work only while the character is fighting (on the battlefield); an equipment or summon follows its carrier. Resources and the pantheon card use theirs from the pantheon.
  - **Resources shown on the Battlefield are still in the pantheon.** The board also draws a player's resources with a CONFRONTATION ability on the Battlefield scene (while that player has characters there), only so they can be used where the battle is. That's display only: for every rule they stay in the pantheon. They aren't fighters, add no STRENGTH, aren't assigned or sent back in Reorganization, effects that touch "the battlefield" or "fighters" don't affect them, and effects that touch the pantheon do. When writing rules or card text, always say they're in the pantheon.
- **Equipment and summons:** their abilities work even if the carrier is tired; only the equipment itself being tired stops them. A tired equipment doesn't halve its carrier's STRENGTH (only a tired carrier fights at half).
- **Where:** abilities work from the pantheon and the battlefield. A few work from other zones (e.g. Bennu from the discard pile).
- **No interruptions:** an ability or card resolves completely before anything else happens.
- **Default zone:** a target with no zone given is in the ability's own zone. INFLUENCE abilities target the pantheon; CONFRONTATION abilities target the battlefield.

### Glossary for card text

| Word | Meaning |
|---|---|
| **Gain X** | Put X POWER in your **central reserve**. |
| **Discard** | Discard from your hand. |
| **Drain** | Remove all POWER from the card. |
| **Drained** | Has 0 POWER (Spanish *agotado*). Not the same as **tired** (*cansado*, turned sideways). |
| **Destroy** | The card goes to its owner's discard. Tokens vanish. |
| **All players** | Both players (the game is always 1 vs 1). |
| **Friendly** | Yours (a friendly character = one of your characters). |
| **Extra cost** | Paid on top of the normal cost, before the action happens. If you can't pay it, you can't take the action. Card texts say "have an extra cost of …". |

- **God:** a character with the trait GOD or GODDESS. "Your god", "a God" and "gods only" include goddesses.
- **Mortal:** any character that is not a GOD or GODDESS (demons, creatures and Great Old Ones included). No card prints a MORTAL trait.
- **Removing POWER:** an *effect* that removes more POWER than a card or reserve has removes whatever is there (Mitsudomoe on an enemy with 1 POWER removes 1). A *cost* (the part before ":") must be paid in full: Heimdall with 1 POWER can't use "Remove 2 POWER from Heimdall: …".
- **POWER on oracle cards:** an effect that adds POWER to a card waiting in an oracle (Asgard, Yasutaki) never brings it into play by itself. The card enters at its owner's next Confirm, if it has enough POWER then.
- **Duration:** a change to STRENGTH, MAX POWER or traits lasts **until the end of the turn**, unless the card says "permanently" / "(permanent)".
- **Timing keywords:** INFLUENCE and CONFRONTATION.
- **Event traits:** FESTIVAL and PLAGUE.
- **Search (e.g. Thor finds Mjolnir):** the found card is equipped normally, so the character pays its cost (with any discount: Thor pays 2 for Mjolnir). The deck is shuffled afterwards. The ability can't be used if the card isn't in the deck or can't be equipped.
- **"Costs X POWER less for …":** for equipment, the discount applies when the carrier is that character (or has that trait). For a character, it applies when its owner's pantheon is the one named (Masakado with Takamagahara).
- **Preparation:** "more than half its MAX POWER" means the POWER on the card in the oracle is greater than MAX POWER / 2 (Thor, MAX 9, needs 5). It moves like Kirin's mortal.
- **Back from the discard (Sleipnir):** the mortal comes back to the battlefield with 0 POWER.
- **Destroy a drained mortal (Sigrun, Annihilation, Dunwich Horror):** any mortal with 0 POWER on the battlefield, yours included.
- **Time Leap ("You become the starting player"):** you become the active player for the rest of this turn; next turn the roles swap as usual.
- **Moving a card from an oracle to the pantheon (Kirin):** any of your face-up mortals, even with 0 POWER. It keeps the POWER it had and the foreign penalty does not apply.
- **Created characters (Aosaginobi):** a mortal of the creating card's mythology; it has only the traits the card names ("a Spirit" has SPIRIT, "an ASHIGARU character" has ASHIGARU, Nemeton's has DRUID and SUMMONER). It enters ready, in your pantheon from an INFLUENCE ability and on the battlefield from a CONFRONTATION one, with the POWER printed (0 if none). *(Confirmed.)* "Destroy it at the end of the turn" removes it at the End of turn.
- **Static abilities** work while the card is in play (or attached to a character in play); a pantheon's work all game.
- **Transfers (Imsety, Hapy):** distribution moves. Imsety gives its owner +1 move; Hapy gives both players -1.
- **Belenus:** nothing the opponent does (cards or abilities) can remove his POWER.
- **The Order:** nothing can add POWER to your reserve, the opponent's opening offer included.
- **Remove X POWER with no card named** ("All players remove 1 POWER", Shemu, Chicomecoatl, Plague of Locusts): from the central reserve, like "Gain X".
- **Cancel a character's ability** (Plague of Frogs, Wicker Man, Gridr, Inanna): **one** ability, until end of turn. If the character has two, the player picks which. **Always-on abilities** (e.g. Enkidu's "cannot meditate") **can never be cancelled or removed**, by any card, on characters, equipment, resources or pantheons alike (the user, 2026-12-11): cancelling or removing "the abilities" of a card takes only the ones it uses. *(Confirmed.)* **Cancel a pantheon's ability** (Mictlan, Descent into the Underworld): the pantheon card's ability, until end of turn. A pantheon's **always-on** abilities (Loka's meditation in CONFRONTATION, Underworld's DEMON discount) can never be cancelled or removed, by these cards or by Nyar Knocks at Your Door and Cthulhu: only the abilities it uses are; a pantheon with none is not affected (the user, 2026-12-11). "Permanently remove an ability" (Cthulhu, Shub-Niggurath, Yig, Yog-Sothoth) lasts all game.
- **"…removing as much POWER as its cost"** (Book of the Dead, Shining Trapezohedron, Architect's Plans): paid from your central reserve.
- **STRENGTH bonuses and penalties** (Theseus, The Theft of Fire, Scorpion King's Mace): only changes from abilities, design cards and events. Equipment keeps its STRENGTH.
- **Back from the discard to the pantheon** (Hela, Charon, Bennu…): with 0 POWER, like Sleipnir.
- **Flip (Mist of the Smoking Mirror):** reveal the face-down top card of one or two of your oracles.
- **The Cats of Ulthar:** until end of turn, no card or ability can choose that character.
- **Copying an ability** (Byakko, Tzompantlis, Xipe-Totec, Palace of Moctezuma, Muork, Huitzauhqui, Huitzilopochtli…): the copying card gains that ability until end of turn and can use it once; "this character" in the copied text means the copying card. A summon or equipment copies onto its carrier. Huitzilopochtli's 100,000: the summoner's MAX POWER becomes the enemy's until end of turn.
- **Using an enemy's ability "as if it were yours"** (Loki's Apples, Debt of Honor): the enemy card pays the ability's own cost (it gets tired, loses POWER); you get the effect.
- **Taking control** (The Judgment of Osiris, The Black Ant, Nue): permanent. The card moves to your side; if destroyed it goes to its owner's discard.
- **"That player must decide which army controls it"** (Betrayal of Ephialtes, Wepwawet, Chariot of Nodens): the character's owner picks the army; it fights for it this turn, then returns to its owner's pantheon at reorganization.
- **Puk:** the character comes back after your next move of any kind except passing (a card, an ability, meditating, equipping, assigning), or just before the battle resolves.
- **Konibori:** until end of turn.
- **Yoni:** until end of turn; you can name any card in the game.
- **War Tactics:** no effect in a 1-vs-1 game (both players always take part in the confrontation).
- **Silence:** a silenced card's (or pantheon's) abilities don't work for the duration.
- **Tokens:** a token created by a card takes that card's mythology. All cultist tokens are the same "Cultist" token.
- **Effects that create oracles** (New Oracle, Bhutas): no limit on the number of oracles.

### Revised card text (agreed with the user, 2026-12-11)

Besides the printed (legacy) text, the game writes each ability's text from its data (`src/data/revisedText.ts`), so the same effect is always worded the same way. Conventions:
- "target" = you choose it; "each" = all of them. "friendly" / "enemy" instead of "your" / "an opponent's".
- No zone named means in play (pantheon or battlefield); a zone is named only when it matters ("on the battlefield", "in your pantheon").
- Tiring only picks ready cards and readying only tired ones (the engine enforces it), so "ready" / "tired" isn't written on targets.
- "Tire this card" as a cost is a small leaning card icon; keywords are chips.
- An ability the writer has no phrase for yet keeps its printed text (about half of them so far).

### Deferred or simplified (first version)

- **Not playable in 1-vs-1:** War Tactics.
- **Printing variants:** when a card has two printings, only the newest one is in the game.
- **Simplified:** a few "the controller decides the army" cards keep characters in their owner's army.
- **Simplified:** some POWER splits are made even, or put on a single character.

### Interpretations used in the card data (confirm or correct)

- **Extra costs per action** (Jason's Ships, Chicomecoatl, Eclipse): every action except passing pays them (design cards, abilities, meditating, equipping, assigning), only during the phase they name. Jason's Ships takes 1 POWER from one of your characters; the others from the reserve. *(Confirmed.)*
- **Osiris:** the mortal comes from one of **your** oracles. *(Confirmed.)*
- **Poseidon:** like Thor, he finds the Trident and equips it, paying its cost. *(Confirmed.)*
- **Nue, Thebes:** the moved equipment ignores its cost but follows the equipping rules (summons only on SUMMONERs, gods-only equipment only on gods…). *(Confirmed.)*
- **Copying a card with two abilities:** you pick which one. *(Confirmed.)*
- **Rivers of Power:** four picks, each removing 1 POWER from one of your characters; the same character can be picked again. *(Confirmed.)*
- **Pain and Life:** X is at most 3 and at most the summoner's MAX POWER (it can't go below 0); it gets -X MAX POWER and +X STRENGTH. *(Confirmed.)*
- **Flesh-Eater:** its creatures are destroyed right after the battle. **Ra:** the STRENGTH lasts until end of turn. *(Confirmed.)*
- **Hephaestus:** the created weapon is a token named "Forged Weapon" (+1 STRENGTH / +1 MAX POWER), for any of your characters without a weapon. *(Confirmed.)*
- **Equipment slots:** a character carries at most 1 weapon and 1 armor, plus any number of other equipment.
- **Loki, Sasuke, Charioteer, Pegasus:** their CONFRONTATION ability works from the pantheon. *(Confirmed.)*
- **Loki (move rule):** in the pantheon he can only move himself to the battlefield; on the battlefield he can move any of your characters from the pantheon.
- **Death of the Firstborn:** the opponent picks which of their characters with that MAX POWER is destroyed. *(Confirmed.)*

### ERA II expansion data (2026-12-05)

- **325 ERA II cards** were added from `scripts/cards/cards.new.json` (brief: `scripts/cards/HANDOFF-new-cards.md`). They carry `"playable": false` in `src/data/cards.json`: they show in the collection but can't go in a deck until their abilities are written as data. When you encode a card, remove its `playable` flag; the coverage test then checks it.
- **Duplicates:** checked by id, printed code, English and Spanish name (accent- and punctuation-blind, fuzzy too) and ability text against the existing catalog. None. A test now fails if two cards share a name.
- **Sitting Bull (TC0019) and Sosondowah (TC0020)** are two different cards; Sitting Bull's Spanish name is misprinted as SESONDOWAH. *(Confirmed.)*
- **Abode of Apsu** is Sumerian (`abode_of_apsu`) and **Yoni** is Hindu (`yoni`). *(Confirmed.)*
- **Belenus (`belenus`)** no longer has a printed code: CP002 was a guess, and CP002 is printed on Danu (`danu`).
- **Mythology traits:** HINDU, SUMERIAN, NATIVE and VOODOO lock a card to that pantheon, like NORSE.
- **Answered `verify` notes** *(confirmed)*: Ankou costs 4; Judgment of Ammit is Aztec; Nammu is Sumerian; Winged Helm is Norse; Ganesha's bonus covers the whole Distribution; Peace Pipe's choice is made by the character's controller; an ability with no "Tire" in its cost is used once a turn without tiring.
- **Gajendra** *(confirmed, text changed)*: "Your opponent's next action that targets one or more characters must target Gajendra." Actions that target nothing are still allowed.

#### ERA II rules *(confirmed)*

- **Exile:** a separate zone per player. A card exiled by an effect is controlled by whoever exiled it (it counts as theirs for effects that look at exile). Exiled cards don't come back unless a card says so.
- **Voodoo counters:** an equipment token (cost 0, -1 STRENGTH, +0 MAX POWER) put on an enemy character. It reads "destroy this card if you win a confrontation": when the carrier's army wins a battle, every voodoo counter on that side goes away. Otherwise they stay between turns. If the character leaves play, its counters go with it.
- **PORTAL** cards put a card into play directly; **NEWS** cards sit face-up on an oracle (any oracle, yours or the opponent's) and are discarded when that oracle empties. Both are cards in play: their statics work and they can be destroyed.
- **Phase order:** see section 4 (the turn's phases). Next turn's order, if a card changed it, is in `nextTurnOrder`.
- **World Renewal:** the extra moves count for assignment moves too.
- **Assignment costs:** some cards make moving a character to the battlefield cost POWER (from the reserve) or require reserve.
- **Durations:** anything that doesn't say "permanently" lasts until the end of the turn.

- **Extra costs** *(confirmed, texts normalized)*: Izanami's Curse, Chicomecoatl, Eclipse, Jason's Ships, Transformation into Gros-Bon-Ange and Djakou all say "have an extra cost of …". A player who can't pay can't take the action (or can't target Djakou).
- **Mythology names match their traits** *(confirmed)*: the new mythologies are **Sumerian** (trait SUMERIAN), **Native** (trait NATIVE) and **Voodoo** (trait VOODOO). "Sumerian character" or "if it is Native" means that mythology.
- **PORTAL cards** have their static first and the "put into play" ability second; playing one runs its first written ability.

#### ERA II card readings *(confirmed with the owner, 2026-12-05)*

- **Zones:** CONFRONTATION cards that name no zone ("your mortal", "your SPIRIT characters": Tawiskaron, The Creator, Kingu, Danu, Druidic Ritual, Geb) reach only the battlefield. A cost like "Destroy your mortal" comes from the ability's zone (INFLUENCE: pantheon; CONFRONTATION: battlefield).
- **Whose card:** when the text says neither "your"/"friendly" nor "enemy", either player's cards count (Surya, Galatea, Sargon, Gridr, Ninurta, Diancecht, Twyn Path, Finn McCool).
- **"Up to X"** (Tiamat, Gae Bolg): 0 to X.
- **"For the rest of the turn"** abilities printed as INFLUENCE (Akupara, Amulet of Brokkr) are used once a turn and last until the End of turn.
- **World Destruction:** tires every card in play: characters, resources, equipment, PORTAL and NEWS cards. Pantheon cards are not cards in play.
- **Call of the Zombie:** the character can't be readied (by effects or Reorganization) until next turn's Reorganization.
- **Isse:** until end of turn, removes the text of a card in an oracle or a pantheon (not a pantheon card).
- **Hiawatha and Deganawidah:** counts the mythologies among the opponent's characters.
- **Cromlech:** once a turn per card ("this card's ability").
- **Lady of the Lake, Amenhotep III:** friendly cards only.
- **Shiva:** all your characters in play give 1 POWER each if they have any.
- **Tlahtocolli Sacrifice:** half the cost (rounded down) goes on a friendly character or resource in your oracle.
- **Also as encoded:** Mistletoe Rite's -1 MAX POWER is a cost; Arthur's Honour's KNIGHT is permanent; Umu tires summons too; Gros-Bon-Ange ends on a tie; Papa Legba can feed a face-up character or resource in your oracle; Kalfu's Smile counts both sides; Agwe moves a character from a pantheon; Nergal's Plague skips a player with nothing to tire; Descent into the Underworld cancels the opponent's pantheon card.

#### The last 16 cards (playable since 2026-12-10)

These waited for new pieces of the effect language. How each one reads:

- **Nidavellir:** every weapon and armour you equip this turn costs 1 POWER less (not just the first; summons and other equipment don't).
- **Brigid:** if you win this turn's confrontation, gain half the margin of victory, rounded down, in your reserve.
- **Laughter of the Woods:** use a CONFRONTATION ability of one of your pantheon characters as if it were fighting. It counts as that card's use for the turn (the user, 2026-12-10), so it needs a use left and the card pays the ability's costs.
- **Loka:** your characters can meditate in CONFRONTATION too (as a CONFRONTATION action), in the pantheon **and on the battlefield** (the user, 2026-12-11). Its INFLUENCE trait GOD lasts until your next INFLUENCE phase.
- **Red Fort of Agra:** look at the top two cards of your design deck, draw one; the other goes back on top (the user, 2026-12-10).
- **Tower of Babel:** DEMON and +3 STRENGTH until end of turn; if the character goes back from the battlefield to the pantheon this turn (Reorganization or an effect), it is destroyed. A character that never fights is safe.
- **Cloak of Light:** its carrier can't be destroyed.
- **Etana and the Eagle, Votive Axe:** only the chosen character can't meditate / can't gain POWER this turn (POWER from any source: effects, meditation, moved POWER).
- **The Turtle's Back:** name Action or Equipment, then pick a player; you look at the top card of their design deck and discard it if it is of that type.
- **Papa Legba's House:** an enemy fighter with at least 4 voodoo counters loses all of them and fights on your side (the user, 2026-12-10); right after the battle it goes back to its owner.
- **Sale of the Soul:** your character gets +2 STRENGTH and 2 POWER; if it goes to the battlefield this turn, it is destroyed at the end of the turn.
- **Ritual Dagger:** the POWER costs of your next INFLUENCE action (a reserve cost, an equip cost, POWER removed from a card) come from the dagger's character instead. Any action uses it up, even one that costs nothing (the user, 2026-12-10).
- **Bodily Weakness:** -1 STRENGTH per voodoo counter on the character.
- **Ecstasy:** 2 POWER on your character; it is destroyed at the end of the turn.
- **Maneki Neko:** search your design deck for a PORTAL into your hand, then shuffle the deck.

#### Binder batch of 2026-12-10 *(confirmed with the user, 2026-12-10)*

39 cards from `scripts/cards/cards.batch-2026-12-10.json` (32 from five photos, 7 more from a sixth: Indra, Narada, Agastya, Durvasas, Apsara, Tonatiuh, Apop), playable since 2026-12-10 (brief: `scripts/cards/HANDOFF-2026-12-10.md`; tests: `src/data/abilities/binder2026.test.ts`). How they read:

- **Vánaras ("your unopposed character"):** works only when the opponent has no characters on the battlefield; then one of your fighters gets +2 STRENGTH.
- **Lahamu and Lahmu:** a cap. After it, each player may take at most 2 more actions in this phase. Passing is not an action and doesn't count; play goes on as usual (play, pass, play…) and the phase still ends on two passes in a row. A player who has used both can only pass.
- **Marduk's Bow:** its INFLUENCE ability moves the character to the battlefield right away, with no assignment cost; it fights this turn.
- **The Creation of Man:** each time you play a CONFRONTATION action, you choose whether to pay it from your fighter as usual or from your reserve.
- **Rishis (cancel an ability of a card):** any card, until end of turn. Like the other cancel effects, it can't stop an always-on (continuous) ability, such as Belenus's "nothing the opponent does can remove his POWER".
- **Jack:** Celtic, ERA I. It copies a trait from any card in play onto one of your characters, or removes a trait from a character in play; both are permanent.
- **Pandora's Box:** can't be played while any card in your oracles has POWER on it. The same limit applies to **Bhutas** (splitting an oracle) and follows the oracle-discard rule (only a card with no POWER on it can leave an oracle).
- **Return to the Origin:** a mortal on the battlefield; it keeps its POWER in the new oracle. An opponent with no mortal there does nothing.
- **Scroll of the Titans:** reducing the margin stops at 0 (a tie); it never flips the winner.
- **Yata no Kagami:** up to 3 POWER in total, split as you like among your ready characters.
- **Cunning Fortune (Ladina Fortuna):** Cthulhu (printed PA018, the Cthulhu set's P prefix). The discard is a cost.
- **Indra:** the GOD trait lasts until end of turn.
- **Narada and Agastya ("a design deck"):** either player's; you choose which each time. Agastya looks at the top 3 and puts them back in any order (`reorderDesignTop`; `peekDesignTop` can now look at the opponent's deck).
- **Apop (printed EP019)** is a separate card from Apophis; both stay. **Ahmose** has STRENGTH 1, as printed (the catalog had 2).
- **How the new pieces work in the engine:**
  - `requires` on an ability: it can't be used or played unless the condition holds (Vánaras, Pandora's Box, Bhutas). A condition's amount can now have `atMost`.
  - Rule `winnerGets` (Rudra's Attack, Fomorian Tyranny): applied after the battle when there is a winner. Rule `actionCap` (Lahamu): counts down on every action, blocks actions at 0, passes are free. Rule `cardAssignCost` (Sword of the Moon): one card's assignment cost.
  - Static `ownMythology` (Holi): the owner's characters in play count as the owner's mythology. Static `confrontationFromReserve` (Creation of Man): the printed cost of a CONFRONTATION action becomes an `orReserve` cost; when both ways are possible the player is asked ("Your fighters" / "Your reserve"). From the reserve the player still names the fighter who plays it, for free.
  - Effect `rebuildOracles` (Pandora's Box): every card in your oracles is shuffled and dealt face down into N new oracles; NEWS on them are discarded.
  - `newOracle` from a card in play (Return to the Origin): its equipment is destroyed, it keeps its POWER, and the oracle goes face-up to its owner.
  - `swapTiming` with `permanent` (Lilith's Deception) survives the end of turn. `takeControl` with `noDestroy` (Freya's Spell): the card can't be destroyed while borrowed.
  - "Can only be equipped to a GOD or a KING" is not gods-only; it is an `equipRestriction` (GOD, GODDESS, KING, QUEEN).
- **Defaults used, not asked:** Addanc's POWER goes on the face-up top card of an oracle you choose; Lilith's Deception can target either player's resource; Odyssey makes each player tire one of their own fighters; Keiko counts the armor on all your characters in play.
- **Mythology fixes:** Auriga is Egyptian (printed EX001), Annihilation and Wildfire are Norse (printed NA002, NA005), Thorey is Norse (printed NP017). Done 2026-12-10, along with Charioteer (Greek → Egyptian).

#### Still open

- ~~Is Assignment really part of Confrontation?~~ Yes, confirmed by the user (2026-12-08): Samsara's "before CONFRONTATION" means before Assignment.

---

## 7. Content target

- **Cards:** all ERA I cards and the ERA II cards we have; every card is playable.
- **Mythologies:** Norse, Japanese, Egyptian, Aztec, Greek, Cthulhu, Celtic, Hindu, Sumerian, Native, Voodoo and Gray (no mythology).
- **Prebuilt decks:** Asgard (Norse), Takamagahara (Japanese), Nut (Egypt), Tlalocan (Aztecs), Olympus (Greeks), R'lyeh (Cthulhu) and Underworld (Demons from every mythology).
- **Card data:** card abilities are structured data in `src/data/abilities/`, with the effect DSL in `src/data/effects.ts`. The engine walker is in `src/engine/abilities.ts`. All game tunables are in `src/config.ts`.
