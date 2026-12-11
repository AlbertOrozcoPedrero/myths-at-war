# Project status

The one page to read first in a new chat: what exists, what's next, what's still open. Keep it current: update it in the same commit as the work it describes.

_Last updated: 2026-12-11._

## Done

- **Rules engine** (`src/engine/`): every phase of the game, every card's abilities written as data, lasting rules, battle resolutions, control effects and statics. A test checks that every printed ability has data and gets used in bot games.
  - Deck rules: GOD and GODDESS cards are unique (one copy each); at most 2 BATTLE cards per deck.
  - The oracle discard: once a turn, after the reveal and before your first POWER move.
  - ATTACK is called STRENGTH everywhere players see it (2026-12-11: the Spanish cards say F, Fuerza); the code still says `attack`.
  - Tiring only chooses ready cards and readying only tired ones, for costs and effects (2026-12-11), so card data no longer says `tired` for it; 10 cards (Thor, Ymir, War Paint…) could tire an already tired card before.
  - Loka lets characters on the battlefield meditate in CONFRONTATION too (2026-12-11).
  - Always-on abilities can't be cancelled or removed, on any card (2026-12-11): cancelling "the abilities" of a card (Nyar Knocks at Your Door, Cthulhu, Mictlan…) takes only the ones it uses (Loka keeps its meditation, Underworld its discount, Houou stays indestructible).
  - **Fast assign** (a Settings option, 2026-12-11): both players assign at once, as many as they like, and pass once; picks stay hidden until both have passed (see game-mechanics.md, Assignment).
- **Settings screen** (main menu): Assignment Classic / Fast assign.
  - Board marks (2026-12-11): both players' gems and gold frames show all phase long, whoever is acting; a card you may pick as a target shows a red crosshair on its bottom edge (the gem stays on top).
  - Picking an equipment or summon as a target (2026-12-11): its character lights up; tap it to fan its pieces and tap one (before, there was no way to pick one and the game got stuck). Test: "Target an equipment or summon".
  - Bigger numbers on board cards (2026-12-11): Settings → Numbers on board cards (Normal, Large, Larger, Huge), Large by default.
  - Laurel and glow (2026-12-11): a gold laurel wreath around the first player's reserve badge; the half of the player who has to act glows white.
  - Taking a move back (2026-12-11): Cancel works while choosing a played card's or ability's targets, after its costs are paid, until something hidden comes out. Test: "Cancel after paying (Mitsudomoe)".
  - Collection and deck builder share one browser with more filters (what it does, STRENGTH, MAX POWER, trait) and ★ favorites; in the deck builder a tap adds a copy, the count badge takes one out, a long press reads the card (2026-12-11).
- **Bot:** tries every legal move and plays the one that scores best.
- **Cards and decks:**
  - the full catalog and a collection screen with filters;
  - the ERA II expansion: 325 more cards and four new mythologies (Hindu, Sumerian, Native, Voodoo). **all 325 are playable** (the last 16 since 2026-12-10, with new effect-language pieces; how each reads is in `docs/game-mechanics.md`, "The last 16 cards"). New rules: exile, voodoo counters, PORTAL and NEWS cards, hand limit 7, phase order, assignment costs;
  - **binder batch of 2026-12-10:** 39 more cards (Hindu 11, Celtic 6, Japanese 6, Sumerian 5, Greek 5, Norse 2, Aztec 2, Egyptian 1, Cthulhu 1; the last 7 from a sixth photo), **all playable** with their new rules (margin stops at a tie, winner rewards, action cap, pay from reserve, rebuild oracles…; tests in `src/data/abilities/binder2026.test.ts`). They still need art (part 3 of the brief `scripts/cards/HANDOFF-2026-12-10.md`; Charioteer may need an Egyptian redo); the user's rulings are in `docs/game-mechanics.md`, "Binder batch of 2026-12-10". The same day Charioteer moved to Egyptian (GQ006 → EQ008), Annihilation and Wildfire to Norse (UA002 → NA014, UA004 → NA015) and Thorey to Norse (XC006 → NC024); old IDs still load through `RENAMED_IDS`. `scripts/cards/card-index.py` writes `card-index.md` (every ID and the last ID per group) for the next photo batch;
  - seven prebuilt decks (Asgard, Takamagahara, Olympus, Tlalocan, Nut, R'lyeh, Underworld);
  - a deck builder with saved decks and deck codes.
- **Online play:** one phone hosts and a friend joins with a code, through a Cloudflare Worker relay. The web version is live (see `docs/online.md`).
- **Main screen:** two gods face off at the top, a random pair of different mythologies each time you come to it (no loop since 2026-12-08: it drained the battery); the title in a banner below their faces; the menu. A main screen editor (long-press the title) to pick each side's gods, timing and placement, and copy the result as a config for the code.
- **Board design (see `docs/ui.md`):**
  - card faces with round type-colored badges;
  - the spotlight and carousels; the spotlight card follows the printed cards' details (ringed badges, mythology icon in STRENGTH, a myth-tinted effect box for characters, flavor quote at the bottom when it fits);
  - a pixel-art icon per mythology;
  - small cards (collection, hand, oracles, field) use the spotlight's ringed badges, right in the corners, with the mythology icon in a character's STRENGTH, and alone in a pantheon's top-left badge;
  - the hand: an arch on the shelf that opens in place into a big fan; drag cards sideways to rearrange, or up onto the board to play them (equipment onto a glowing character; drag back down to put it back); summon badges on characters are blue; the card you're over grows and glows gold;
  - soft glows (layered shadows inside each card, so they follow its animations) for usable, hovered and battle-bound cards; Skia effects (smooth and soft): ember trails behind cards deploying from the oracles; a battle clash where each fighter's STRENGTH flies into its army's total, the totals collide with sparks, the loser's half shakes and its reserve shows the loss; deployed cards fly off before the board scrolls to the next phase;
  - your pantheon and battlefield cards can be dragged to rearrange them, and during Assignment dragged up into the enemy's half to send them to battle; a face-up oracle card can be dragged up to discard it (any time in your Distribution while it has no POWER, once a turn); the open hand is always one row; a held card (from the hand or the board) casts a shadow and passes over the phase line; oracles about to be revealed no longer blink face-up before the flip; a character going to battle leans forward with a red glow (no more ⚔); the draw animation and the hand carousel;
  - the board's background: each side's mythology icon as an outline facing its player, under slow fog in the mythology colors and twinkling stars (Skia), reaching under the hand;
  - the middle line, which opens into each phase's banner and folds back (one component);
  - a fast opening deal (all cards at once), then the Power offer banner, then the coins;
  - the play log drawer;
  - the pulse and dim marking;
  - tired cards lean left and darken; equipment shows as small type badges under the character, which stays full size;
  - POWER gained or lost floats up from the card as +nP / −nP;
  - card pictures load once per game and never blink;
  - the Power offer on the board with a hidden pick and a coin flip;
  - who starts picked by tapping a pantheon card;
  - the board as one column (opponent's oracles, pantheon, battlefield, then yours mirrored): changing scene scrolls both halves at once toward the new zone;
  - the oracle reveal played left to right; a resolved event lifts out glowing, then burns away like a photo held to a flame (a Skia shader); oracles are always the same size; a card played from an oracle flies toward its owner's field (up for you, down for the opponent) and fades out at the middle line;
  - the Resolution clash and the Reorganization step at the end of each turn.
- **Card art** (pixel-art illustrations made with ChatGPT; how to make them and the style guide are in `docs/card-art.md`; cards without art show the mythology color and the name's initial):
  - Counts on 2026-12-11: **Japanese 80/80**, **Greek 75/75**, Celtic 80/82, Cthulhu 72/73, Egyptian 74/75, Norse 66/71, Aztec 62/64, Hindu 40/51, Sumerian 0/55, Native 0/46, gray (multi-myth) 0/33, neutral 0/1, **Voodoo 44/44**. On 2026-12-11 (one sitting, 15 grids before the quota ran out): Japanese finished in its chat https://chatgpt.com/c/6b17ff1c-c90c-83eb-baea-38efa2470cb0 (batches 2-4); Greek finished in a new Greek-only chat https://chatgpt.com/c/6b1b31ca-5818-83ed-879d-99dac2622a31 (batches 1-6, plus a redo of Sphinx's Riddle GA003 without "?" marks); Celtic batches 17-20 in "Preparar arte celta". Earlier: Voodoo 44/44 (all, 2026-12-10/11: 11 grids plus a single redo of City of Kapko, whose clocks had Roman numerals; order gods, Loa spirits, mortals, pantheons, resources, events, equipment, summons, actions, since there is no Voodoo prebuilt deck yet; chat https://chatgpt.com/c/6b1b2c40-f8d4-83ed-9261-c5ab66566477). Earlier notes: Cthulhu 72/72 (all, in one day: 18 grids plus two single redos of Nyarlathotep and The Beast in the Cave), Egyptian 73/73, Norse 66/66 and Aztec 62/62 (all); Hindu 40/40 (all, 2026-12-09: 10 grids plus a single redo of Codes, in order gods, mortals, pantheons, resources, events, equipment, summons, actions, since there is no Hindu prebuilt deck yet); Celtic 64/76 (2026-12-10: 16 grids in one chat before the daily quota ran out, same order as Hindu since there is no Celtic prebuilt deck: every character, pantheon, resource, event, equipment and summon, and the actions up to Ibar Aibar); Japanese 68/74 and Greek 54/71 (every prebuilt-deck card plus most others). The 12 main Egyptian gods were redone bigger and more epic;
  - poses vary on purpose; gods look divine (majestic, or in battle fury for war gods), mortals can be in action (from Egypt on, written in the style guide).

## Test scenarios

- The main menu has a **Test** screen: scenarios that open the board at a set state and phase and play one move or animation (see ui.md, Testing). Add a scenario for each new animation or interaction. Leaving one (options ☰ → Back to tests) goes back to the list.
- **Discard from your hand** (2026-12-08, the user's design): the hand opens by itself; tap cards to mark them (red ✕), then the Discard button. A drop zone was tried and dropped: tapping is enough. Once confirmed, the discarded cards float up above the hand and burn away. Replaces the list panel for choices of cards in your hand.

## Bars and crowded boards (2026-12-08)

- ~~**Bars**~~ done: thin bars (36 px) with no close button (an options ☰ menu on the top bar has Resume and Main menu instead), the pantheon card as a small picture (no gem since 2026-12-09), the reserve as a POWER-style badge, and the pantheon's name. The user chose this layout from three sketches (badge in the middle, art banner).
- **Crowded pantheon** (done 2026-12-08): from 16 characters (user's pick, where cards would start shrinking), identical ones stack into one card with ×N (same card, numbers, tired state and equipment). A card that can only meditate no longer glows (user's call). The tired back row was tried and turned off (user didn't like it; `tiredRowFrom` 0). A card that changes and leaves its stack shows right next to it (user's call). A copy that changes and leaves its stack still shows its change (POWER float, meditate swirl). Tests: 20/30/40 × 0–30% tired, 20/30/40 mixed, and three stack tests. Earlier notes: with 20 characters cards shrink to ~50 px, tired cards tilt over their neighbours, nearly everything glows and the hand covers the last row. Ideas proposed: pile identical cards with a ×N count, tired cards in their own smaller back row, a minimum size with a +N slot opening the whole pantheon, round tokens when crowded. Test: "20 in your pantheon".

## Next (ideas, not started)

- **Showing what happens (plan agreed with the user, 2026-12-08; build in this order, one commit each, show the user before committing):**
  1. ~~**Passed chip**~~ done: a "PASSED" chip until someone acts or the phase ends (`passedPlayer()`). Moved off the bars (2026-12-08, user's pick from four sketches): it stamps onto the middle line on the passer's side. The main button then moved off the bottom bar too: it sits just under the middle line at its right end ("PASS", the same size as the PASSED chips, and your own blue PASSED chip replaces it once you pass, so both sides look the same and nothing jumps; the user dropped "Pass · ends phase" so it fits closer to the line), and the bar no longer repeats the phase name.
  2. ~~**Oracle discard burns**~~ done: a card discarded from an oracle lifts and burns away like a resolved event.
  3. ~~**Meditate effect**~~ done: a light in the mythology color swirls into the POWER badge, which pulses once.
  4. ~~**New battle clash**~~ done: the board dims, a copy of each STRENGTH badge flies into its army's big total badge, which swells and wobbles like a bubble absorbing it (row by row from the top, left to right, both armies at once); after a pause the totals collide with sparks; the winner's total charges straight through the loser's, which shatters into orbs in its mythology color and badge shards, counts down by the loser's STRENGTH, carries the margin into the loser's half and explodes there (the half shakes) and the margin flies to the loser's reserve on its bar (-X). A tie cracks both totals and stamps TIE.
  5. ~~**Log thumbnails**~~ done: the engine writes every log line with `note(state, text, ...cardIds)`, which keeps `log` as text and lines up `logCards` (each named card's id and definition). An effect's targets are added to the line that played its card (`noteTargets`: "You use ASGARD → THOR"), face-up cards only, so nothing hidden is named. In the play log a line shows the acting card's picture on the left, the text, and its targets' pictures in a column on the right (up to `logThumbsMax`; more show as a +X chip just right of the last picture). Tapping the line opens a spotlight carousel of the acting card and all its targets; tapping a target's picture opens the carousel on that target. Cards still in play show their numbers now.
  6. ~~**Played-card show**~~ done (`PlayShow`): every card played or activated, by either player, once every choice is made, slides in at the middle left, pulses with a glow in its player's color (the targets' numbers change then) and slides back out (slower since 2026-12-08, so you can see it leave). Showing the targets is parked (the user's call: not now, maybe later): a zone tour with beams and an effect card listing each target with chips were both built and dropped as not intuitive.
  7. ~~**Resources with battle abilities on the battlefield**~~ done ( the user chose "just show them as regular cards"): a player's resources with a confrontation ability also show on the Battlefield scene, but only while that player has characters there (no presence, no part in the confrontation), so they can be used from where the battle is. They sit after the fighters, as regular cards.

- ~~**Battery**~~ done (the user noticed the phone warming up, 2026-12-08): measured an idle board (no re-renders of cards; the background redrew 24 times a second with ~65 draw calls each, a timer ran every frame, 85 blurred glows breathed). Done: the background takes one step a second on a plain timer and stops when the app is in the background or the game screen is covered; the main screen picks one random pair (no loop) and draws nothing while covered; the glow beat stops when nothing glows; leaving a game goes back instead of replacing (it piled up a new main menu under every game). Usable cards: no more glow or pulse; a still gold gem at the card's top (the user's pick; a two-tone frame was tried first and dropped).
- ~~**Burning destroyed cards**~~ done: in their mythology color; one step (the user's call): a character lifts while its equipment rises off it, and everything burns together; a lone equipment or summon rises off its character and burns.
- **PASS button over the middle band** (noted by the user, 2026-12-08): when the middle band is expanded, the PASS button is drawn over it; it should sit behind the band.
- ~~**Using equipment when a character carries many**~~ done (the user's design, 2026-12-08): two chips on the right edge (equipment and summons, with counts, no ϟ); tap a character to fan its unit out with its buttons (Meditate, View card) and pick a piece to Use; long-press for the carousel, where Use stays greyed when it can't be used and the squares mark pieces still usable. See `docs/ui.md` (`UnitFan`). Test: "Characters with 0 to 10 equipment".
- ~~**Board polish, 2026-12-09**~~ done (tested by the user on a phone in Expo Go): the gem counts abilities left (the unit's total, closed; each card's own, in the fan) and a card with its own ability left gets a gold frame; no gems in the hand, oracles or bars; the fan lifts the real character over a dimmed board (z-index in layers, no copy); tap an ability's text in the card view to use it, buttons grey out rather than hide; carousel squares in card colors with a gold pointer that follows the swipe; equipment and summon text boxes in their color; STRENGTH and MAX POWER changes float like POWER; going to battle shows crossed swords; badge numbers centered on web; held board cards keep their marks and slide into place; a held hand card's targets show corner brackets (green equipment, blue summon), the one under the finger bright; tired cards only lean (no darkening); a used card's glow is white and its slide-out always finishes; legal actions are worked out once per game state (the fan and dragging were slow on phones). See `docs/ui.md`.
- **Card size jump when a card leaves** (noted by the user, 2026-12-08, for later): going from 5 characters to 4 (e.g. after one burns), the cards jump to a clearly bigger size (one row of 5 at 69 px → 76 px wide, see the "Pantheon rows" tests). Maybe glide the size change, or keep the size until the row changes.
- **More Skia effects:** a shine or foil on the phase banner. Style: smooth and soft, like the first batch.

- **Card art, the rest** (one ChatGPT chat per mythology, see `docs/card-art.md`; ChatGPT's free image quota is about 15-25 images a day). Cards without art, in card-list order:
  - Celtic (continue the chat "Preparar arte celta", https://chatgpt.com/c/6b19dc35-eccc-83eb-94a8-f70d1f838f4f; next is BATCH 21, which hit the quota on 2026-12-11, resend it): the events Imbolc KE003 and Samhain KE004; then single redos of Favour of the Undines KS002 (robe a bit see-through), Balor's Gaze KA004 (the slit-pupil eye is close to a well-known film eye) and Druidic Counsel KA013 (the old druid and curly-haired youth look too much like a famous wizard and hobbit);
  - Sumerian (55, no chat or palette yet), Native (46, no chat or palette yet), gray multi-myth cards XT/XC/XR/XE/XA (33, no chat or palette yet), neutral UA003 Pain and Life;
  - Norse (5: NC024 Thorey, NA014 Annihilation, NA015 Wildfire, NA016 Muspelheim, NA017 Freya's Spell; chat "Norse Illustration Jormungandr"), Hindu (11: HA009-HA013, HR006, HC016-HC020; chat "Ready for Batch 1"), Cthulhu CA025 Cunning Fortune (chat "Pixel Art Guidelines"), Aztec AA016 The Warrior's Offering and AC024 Tonatiuh (chat "Aztec Card Batch"), Egyptian EC024 Apop (chat "Preparar cartas egipcias"; Charioteer EQ008 may need an Egyptian redo).

- **Mythology icons:** already in STRENGTH badges, pantheon cards, the reserve badge and the board background; no other place planned.

- **ERA II:** the last 16 cards (each needs a small new effect), a prebuilt deck per new mythology, then pixel art (`scripts/cards/HANDOFF-new-cards.md` part 3). The board doesn't show exile, voodoo counters or NEWS cards specially yet (they work in the engine).

- **Reorganization animation** (parked by the user, 2026-12-08): cards flying back from the Battlefield to the Pantheons and straightening up. Today the step only shows the result.
- **Bot:** make it use the oracle discard (it never does yet).
- **Web load size:** Skia's code (about 0.3 MB compressed) is in the main web bundle; move it into a chunk loaded with its engine (`import()` came out empty in the dev export, so try the release export).
- **Android build** through EAS (an APK to install), then iOS.
- **Balance passes** using bot-vs-bot simulations.

## Open questions

- **Piles view:** how to see both players' decks, discards and exile. Proposed: a fourth "Piles" scene tab with each player's Design deck, Design discard, Gods discard and Exile (top card and count; tap a pile to browse it). Not decided.

- **Turn phases:** settled (five phases + End of turn; see `docs/game-mechanics.md` section 4). Assignment is the first part of Confrontation (confirmed by the user, 2026-12-08). All the new cards are ERA II (confirmed).
- When a card's effect or a rule is unclear, **ask the user**; don't guess. Record the answer in `docs/game-mechanics.md`.

## Working notes

- Pushing to GitHub does **not** deploy. `npm run deploy` publishes the web version and the relay.
- The user wants to see changes (screenshots, or Expo Go on their phone) before anything is committed.
