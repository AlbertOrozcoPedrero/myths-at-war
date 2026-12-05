# Project status

The one page to read first in a new chat: what exists, what's next, what's still open. Keep it current: update it in the same commit as the work it describes.

_Last updated: 2026-12-05._

## Done

- **Rules engine** (`src/engine/`): every phase of the game, every card's abilities written as data, lasting rules, battle resolutions, control effects and statics. A test checks that every printed ability has data and gets used in bot games.
  - Deck rules: GOD and GODDESS cards are unique (one copy each); at most 2 BATTLE cards per deck.
  - The oracle discard: once a turn, after the reveal and before your first POWER move.
- **Bot:** tries every legal move and plays the one that scores best.
- **Cards and decks:**
  - the full catalog and a collection screen with filters;
  - the ERA II expansion data: 325 more cards and four new mythologies (Hindu, Mesopotamian, Native American, Vodou), in the collection but **not playable yet** (see `docs/game-mechanics.md`, "ERA II expansion data");
  - seven prebuilt decks (Asgard, Takamagahara, Olympus, Tlalocan, Nut, R'lyeh, Underworld);
  - a deck builder with saved decks and deck codes.
- **Online play:** one phone hosts and a friend joins with a code, through a Cloudflare Worker relay. The web version is live (see `docs/online.md`).
- **Board design (see `docs/ui.md`):**
  - card faces with round type-colored badges;
  - the spotlight and carousels;
  - the hand arch, its draw animation and the hand carousel;
  - phase banners that collapse into the middle line;
  - the play log drawer;
  - the pulse and dim marking;
  - tired cards tilted;
  - the Power offer on the board with a hidden pick and a coin flip;
  - who starts picked by tapping a pantheon card;
  - the oracle reveal played left to right with events resolving in place;
  - the Resolution clash and the Reorganization step at the end of each turn.

## Next (ideas, not started)

- **ERA II cards, playable:** the new rules (exile zone, voodoo counters, portals, news, created characters…) and each card's abilities, as listed in `scripts/cards/HANDOFF-new-cards.md` part 2. Then a deck per new mythology, then pixel art (part 3).

- **Reorganization animation:** cards flying back from the Battlefield to the Pantheons and straightening up. Today the step only shows the result.
- **Bot:** make it use the oracle discard (it never does yet).
- **Android build** through EAS (an APK to install), then iOS.
- **Balance passes** using bot-vs-bot simulations.

## Open questions

- The `verify` notes on the ERA II cards (Collection → Filters → Needs checking), e.g. Ankou's cost, Judgment of Ammit's mythology, Nammu's mythology.
- Whether any of the new cards is really ERA I: all 325 were marked ERA II from the photos, and nothing in the data says otherwise.
- When a card's effect or a rule is unclear, **ask the user**; don't guess. Record the answer in `docs/game-mechanics.md`.

## Working notes

- Pushing to GitHub does **not** deploy. `npm run deploy` publishes the web version and the relay.
- The user wants to see changes (screenshots, or Expo Go on their phone) before anything is committed.
