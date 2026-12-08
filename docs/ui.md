# How the board works (UI guide)

Read this before changing anything under `src/ui/` or `src/store/`. The rules are in `docs/game-mechanics.md` and the layout ideas are in `docs/portrait-layout.md`.

## The big picture

- **The engine (`src/engine/`) is pure.** `applyAction(state, action)` returns the next `GameState`. It does a whole step at once: revealing every oracle, or the full resolution plus reorganization of a battle.
- **The store (`src/store/gameStore.ts`) is the only bridge.** It holds the current `game`, the UI state (scene, selection, open views), runs the bot and handles online play. Every new state goes through `commit(next)`.
- **The UI plays the engine's jumps back as small scenes ("show steps")** so the player can follow what happened. The engine never waits for animations; the UI only replays them.
- **Every timing and size is in `src/config.ts` → `CONFIG.ui`.** Never hard-code one in a component.

## Main screen (`src/app/index.tsx`, `src/ui/home/`)

- Two gods face each other at the top (`HomeStage`), blended into each other in the middle and fading toward the bottom (`GodCanvas`, a Skia mask). The title sits below their faces in a banner like the phase banners (gold edges, dark band), then the menu.
- The show is in `src/ui/home/homeShow.ts` (`HOME_SHOW`): a list of gods for each side, how long each god stays (`stayMs`), how long a new one fades in (`fadeMs`) and an extra wait before each side's first change (`delayMs`; both 0 = the sides change together). Each side shows its own list in random order (every god once before any comes back), and never a god of the same mythology as the one on the other side (`nextGod`, checked by a test); if no god fits, the side keeps its god. A swap is a crossfade: the new god fades in sliding a little from its outer edge while the old one fades out the same way.
- Each god has its own placement, in units of the stage height so it looks the same on every phone height: `zoom` (art height), `x` (from the screen's outer edge to the art's outer edge, so the numbers mirror between sides), `y` (from the top) and `flip` (mirrored, to make a god look the other way). When the art starts below the top of the stage, its top edge fades in over `homeTopFade`.
- **Main screen editor** (`/home-editor`; long-press the title on the main screen): the main screen's top exactly as it shows, with tools under it: Play / Edit, the gods of each side (add from a grid of every card with art, searchable, cards already on the side marked ✓; remove), the timing, and for the selected god zoom − / +, Flip and Reset. In Edit mode, drag a god on its half of the picture to move it, pinch to zoom. "Copy config" puts the show on the clipboard as text (the shape of `HOME_SHOW`, with names for reading); paste it in the chat to put it in the code. "Paste config" loads one back (or opens a box to paste into by hand). The work in progress is kept on the device (AsyncStorage) until "Start over from the game's show".
- On a wide screen the page is a centered column (`homeMaxWidth`). On the web the gods appear once Skia's engine has loaded.

## Screen layout (`src/ui/Board.tsx`)

From top to bottom:

1. `TopBar`: the opponent's pantheon, reserve, hand size and turn. A `PASSED` chip after the reserve when they've just passed (`passedPlayer()` in `interactions.ts`: passes are counted in a row and any action resets them, so while there's one the passer is the player without priority); it goes away when someone acts or the phase ends.
2. `SceneSwitcher`: Oracles / Pantheons / Battlefield. A dot marks scenes where you have a choice.
3. `EventLine`: the latest log line, worded from your side by `logLine` (`P0 wins` → `You win`). It stays blank while a show step plays, so it doesn't spoil what's coming.
4. The scene (`Scenes.tsx`): opponent on top, you at the bottom, with the **middle line** (`PhaseLine`, which is also the phase banner) in between. The line is always the same height, so it never jumps between scenes. The Battlefield puts the army totals on the line's ends (see-through, so the background shows; the rules start just past them).
   - The board is one column: opponent's hand (off screen), oracles, pantheon, battlefield, the middle line, then your battlefield, pantheon, oracles and hand. Each half (`ZoneStrip`) stacks its three zones in that order and shows one; the scene picks which.
   - Changing scene scrolls both halves at once, mirrored, while the middle line stays put (`sceneScrollMs`): toward the Battlefield the opponent's half slides up and yours slides down; toward the Oracles the other way. It plays for every scene change: the phase's home scene, the board travelling to a choice and back, the scene switcher, show steps.
   - Zones out of view stay mounted (cards keep their pictures and animations) and can't be tapped.
5. `HandShelf`: the hand's room under the scene (tap to open the hand). Its cards are drawn by `HandLayer`, over the scene and the shelf, so the hand opens upward in place (see Hand).
6. `BottomBar`: your pantheon card, reserve, a `PASSED` chip when you've just passed (as on the top bar), the phase label (`phaseLabel.ts`) and the main button.

Behind the scene and the shelf: `Backdrop` (the board's background, see Skia). The shelf has no background of its own, so the backdrop runs on under the hand. On top of the scene: `TurnEndShow`. On top of the scene and shelf: `HandLayer` (`zIndex` 8: over the scene's choice and prompt panels, under the menus; the View holding it is `collapsable={false}` so phones don't flatten it away and let the hand draw over the action menu). On top of the board, in order: `Toast`, `ActionMenu`, `LogDrawer` (swipe in from the right edge; a line about cards shows the acting card's picture on the left and its targets' in a column on the right, more targets than `logThumbsMax` show as a +X chip; tapping the line opens a carousel of the acting card and every target, tapping a target's picture opens it on that target (`inspectLog`; a card still in play shows its numbers now, one hidden or gone shows as printed)), `HandView` (a hand card in the spotlight), `CardView`. During a show step, a transparent blocker covers everything; a tap skips the step.

The home scene for each phase is in `scenes.ts`. The store moves the board there when the phase changes, and to the scene holding the options when the engine asks you to choose.

## Phase names

- On screen the phases are **Power offer, Who starts, Distribution** (the engine calls it `oracle`), **Influence, Assignment, Confrontation, Resolution, Reorganization** and **Game over**.
- Resolution and Reorganization exist only as show steps, not as engine phases.
- `phaseName()` gives the name; `shownPhaseName()` includes the show steps.

## Phase banner and the middle line (`PhaseBanner.tsx`)

- **One component, two states.** `PhaseLine` is the middle line *and* the banner:
  - **line** (resting): two thin rules with the phase name small between them; the ends can hold extra info (the battle totals);
  - **banner** (open): a dark band across the scene, the rules become its gold top and bottom edges, the name grows big (its font size really changes, so it stays crisp) with `TURN n` above it.
- When a phase starts it opens into the banner, holds, then folds back: the edges split around the name and slide onto the line while the name shrinks into the label. The ends' extra info steps aside meanwhile.
- Every scene renders it in the same place, so it is never rebuilt when the scene changes and there's nothing to hand over. It draws over the scene's halves (`zIndex` 7). At rest it stays under `HandLayer` (8), so a held card passes over the line; open, it goes over everything (12).
- `bannerKey()` (in `phaseLabel.ts`) says which banner belongs on screen. The line hides its name until that banner has played (`bannerDone` in the store), so it never shows it early. The Power offer's coins also wait for it.
- The banner waits for cards being drawn to land first. Order at the start of a game: the opening deal, the "Power offer" banner, then the coins.
- Timing: `phaseBannerOpenMs`, `phaseBannerMs`, `phaseBannerCollapseMs`, height `phaseBannerHeight`.

## Show steps (`ShowStep` in `gameStore.ts`)

`commit(prev, next)` compares the two states and queues steps in `store.show`:

| Step | When | What plays | Component |
|---|---|---|---|
| `deploy` | the phase moved on and a face-up oracle card went into play (`deployed()`) | the board stays on the oracles while the cards fly off (`DeployFlight`), for `deployFlyMs` + `deployHoldMs`; only then does it scroll to the new phase and the phase banner play. No deploy: it scrolls right away | `OraclePile.tsx` |
| `offers` | both POWER offers are in | the opponent's face-down coin flips; the higher offer glows | `OfferSide` / `FlipCoin` in `Scenes.tsx` |
| `reveal` | oracles were revealed | oracles flip left to right; an event stays up, then lifts out glowing like a played card (`liftRise`, `liftScale`, `eventLiftMs`) and already starts burning as it lifts (`eventBurnDelayMs`), burning away like a photo held to a flame (`eventBurnMs`; `EventBurn`, see Skia below) | `planReveal()` in `revealPlan.ts`, `useReveal` and `EventLayer` in `OraclePile.tsx` |
| `resolution` | a battle was fought | the armies as they fought under a dark veil (`clashVeilOpacity`); a copy of each fighter's ATTACK badge (`NumberBadge`) pops off its card and flies into its army's total, a big badge in the player's color, row by row from the top and left to right in each row, both armies at once (`clashStepMs`, `clashFlyMs`; the store adds `clashGatherMs()`); each copy shrinks as it sinks in and the big badge swells and wobbles like a bubble swallowing a drop; after a pause (`clashPauseMs`) the totals rush together and hit on the line (no wobble). The winner's total runs over the loser's without slowing (`clashRunMs`, matched to the rush): the loser's is obliterated on the spot (a `shatter` burst: glowing orbs in its mythology color and shards of its badge thrown the way it was hit, `shatterOrbs`, `shatterShards`), and the winner's counts down by the loser's ATTACK and carries the margin into the middle of the loser's half, where it explodes in a smaller shatter (`clashBoomDelayMs`, `clashBoomMs`): that half shakes (`shake()` in `fx/impact.ts`, read by `ZoneStrip`) and the margin flies as -X / +X to each changed reserve on its bar (`measureReserve()`, `reserveFlyMs`); landing, it calls `hitReserve()` and the bar shows the new reserve at once with the change floating off it (`reserveHitMs`). On a tie the totals bounce back (`clashBounceMs`), crack and burst as TIE stamps onto the line (`clashCrackMs`, `clashTieMs`). No result banner; a battle rule other than the normal one (destroy, steal…) explains itself in a short line | `TurnEndShow.tsx` |
| `reorganization` | a Reorganization was played (`GameState.reorganizations` went up: usually after the battle, before Assignment with Samsara) | the readied Pantheons under their own banner | (banner only) |

How the queue works:

- The **store times each step** (`showStepMs`) and moves to the next one, so tests and the bot never depend on animations. The components only animate along.
- While a step plays:
  - the bot waits;
  - nothing is highlighted or tappable;
  - `resolution` and `offers` show the **state before** the jump (`step.before`), so armies and reserves don't change early;
  - cards drawn at the end of a turn wait until `resolution` and `reorganization` are over (`holdsDraws`).
- `resolution` and `reorganization` have their own banners (`ownBanner`). `reveal` and `offers` play under their phase's banner; the banner waits until a `deploy` step is over.

To add a step: add a kind to `ShowStep`, detect it in `commit`, give it a duration in `showStepMs`, then render it where the scene is drawn.

## Cards

- **`CardFace`** is every small card (collection, decks, hand, oracles, field). It has the art, the name strip and corner badges from `cornersOf()` in `cardStyle.ts`. The badges are the spotlight's (`NumberBadge`: white ring, light-to-dark shine in the card type's color, a character's mythology icon behind ATTACK; a pantheon, which has no ATTACK, gets a badge there with its icon alone, white, in place of a number), drawn over the frame right in the corners (`cardBadgeInset`):
  - ATTACK top left, POWER/MAX top right, COST bottom left;
  - a resource on the board shows its POWER top right;
  - card bonuses (`+1`) sit on the badges too.
- **`SpotlightCard`** is the big readable card, our layout with details from the printed cards:
  - a thin frame in the card's color, just thick enough that the corners of the art and the effect box hide under the corner badges, the art on top (`spotlightArtShare`, 65%), a slim name band with a light-to-dark shine (`spotlightNameBand`), then the effect box;
  - the effect box: traits, a line, the abilities, then the flavor quote in italics at the very bottom of the box, beside the COST badge (never over it), shown only when it fits under the abilities (long abilities hide it). Abilities too long for the box shrink in small steps until they fit, down to `spotlightMinTextScale` (70%); past that the box scrolls. The quote never makes the text shrink. A character's box is its mythology color watered down (`spotlightWash`) with black text; other cards keep the dark panel with gold labels;
  - the numbers sit in ringed badges (`NumberBadge`, the same as on small cards) a few pixels in from the corners (`spotlightBadge`, `spotlightBadgeInset`), same places as on every card. A character's ATTACK badge shows its mythology icon behind the number, like the printed cards; a pantheon shows its icon alone in that corner (`mythIconOf()` in `cardStyle.ts`);
  - no card code, artist or game name on the card.
- **Mythology icons** (`src/ui/mythIcons.ts`, drawn by `MythIcon`): one 16 x 16 pixel-art silhouette per mythology, after the symbols on the printed cards: Norse hammer, Japanese torii, Egyptian ankh, Aztec step pyramid, Greek temple, Cthulhu tentacled head, Celtic cross, Hindu lotus, Sumerian eight-pointed star, Native feather, Voodoo skull. Gray has none. Used in every character's ATTACK badge and as the pantheon's corner badge (spotlight and small cards); meant for other mythology marks too.
- **`Spotlight`** is the overlay: a card fades in, with buttons under it, never on it. With `more` pages it becomes a swipeable carousel. A unit (character plus equipment) and the hand both use it.
- **`CardToken`** is a card on the board, always full size. A character's equipment shows as small round badges on its bottom edge, one per piece with an icon for its type (`GEAR_ICONS` in `theme.ts`: ⚔ weapon, ♜ armor, ❂ amulet, ☸ chariot…), up to `gearIconsShown` then `+n`, in the piece's frame color (`typeColor`: summons blue, other equipment green); a usable one pulses, a tired one is dim. Tap the card to see the whole unit. Other marks:
  - ϟ when equipment can be used;
  - ✓ when picked;
  - going to battle (during Assignment): it leans toward the enemy by `assignedLift` of its height (yours up, theirs down) with a red glow (`COLORS.battle`);
  - a hand card held over it (a valid target): it grows to `dropHoverScale` with a solid gold ring (`dropHover` in the store);
  - tired cards lean left by `tiredTiltDeg`, are drawn a little smaller (`tiredScale`: the face is laid out at that size, never shrunk by a transform, because iPhones draw a shrunk picture from a blurrier copy and it looks pixelated) and darken (`tiredShade`) but stay solid; the equipment badges don't tilt (equipment on a tired character isn't tired);
  - a change of a card's POWER floats up from its POWER badge as `+2P` (green) or `−1P` (red): `PowerFloats` watches the number, so every effect shows without engine support.
- **`CardFace` keeps one layout whether it glows or not** and skips redrawing when nothing it shows changed (`memo` with `sameCard`). Changing its layout rebuilt the card and reloaded the image, which flickered.
- **Card pictures never blink.** `CardFace` draws art with `expo-image` (`cachePolicy="memory-disk"`, no fade), and `Board` calls `preloadArt()` (`src/ui/preloadArt.ts`) with the game's cards when a game starts, so every picture is in memory before it's first shown (opening the hand, a reveal). Rule of thumb: never swap a card's component for another to animate it; keep it mounted in the same place and put the animation in layers over it.
- **Collection** (`src/app/collection.tsx`): every card, filtered by type, mythology, cost, ability, ERA, unique, needs checking and **not playable yet**. A card that isn't playable says so under its spotlight. The deck builder hides those cards and mythologies with no playable card.
- **`OraclePile`** is an oracle: the face-up top card (with live numbers) or a card back, a depth edge and a count. The card stays mounted through reveals: the flip, the event (glow, shine, burn) and the card back are layers driven by animation values the oracle owns (`useReveal`). While a reveal waits behind another show step (the offers or a deploy play first), the cards it will reveal already show their backs (`waiting`): the game state has them face-up, and showing them would blink before the flip. The slot glows, not the card. A card played from an oracle (it went into a pantheon) flies toward its owner's pantheon, which lies past the middle line in the board's column: yours flies up, the opponent's flies down, and it fades out as it leaves the half (`DeployFlight`: it lifts out glowing, then speeds up; `deployFlyMs`, `deployLiftShare`, `deployRise`). It watches the oracle's top card, so it works for both players and every way a card gets played. A card discarded from an oracle (by its owner or an effect) burns away where it lay instead, with the same lift and fire as a resolved event (`LiftAndBurn` in `EventBurn.tsx`, shared with the reveal); not during a reveal, where the event burns itself. One exiled or taken just goes. The oracle must never be rebuilt while it watches (it would miss the card leaving), so its drag wrapper (`Grab`) is always there, only switched on and off.
  Its card is always the same size: it leaves room for the deepest stack, and the oracle grid is sized for at least `CONFIG.setup.oracleCount` piles (`FitGrid`'s `minSlots`), so cards don't grow as oracles run out.

## Usable, targets and dimming (`Pulse.tsx`)

- Anything you can use or pick now glows with a soft white pulse. Every glow is a `Glow` (`src/ui/fx/Glow.tsx`; `PulseGlow` is its `pulse`): a view inside the card's wrapper with a thin bright edge and layered box shadows (a tight glow and a wide soft halo), drawn natively on phones and the web. Kinds: `pulse` white, `hover` gold and steady, `battle` red and breathing gently. One shared beat (`useBeat`) drives the breathing.
- Glows belong to their card, never to a shared layer: that way they follow every animation the card makes (hover growth, the battle lean, gliding, zone scrolls, fades). A shared canvas was tried and dropped: on phones, measuring a view doesn't see animations run by the native driver, so a shared layer can't follow them.
- While you're picking a target (an engine choice, or equipping from the hand), everything that isn't a target fades to `dimOpacity`.
- Don't use colored borders for highlights: card colors already mean the card type.

## Hand (`HandShelf.tsx`, `handLayout.ts`)

- **Closed:** an arch of card tops on the shelf (`shelfSpots`). Tap the shelf to open it.
- **Open:** the same cards grow in place into a big fan along the bottom, always one row however many cards (`fanSpots`, `handMaxCardWidth`, `handOverlapShown`: cards shrink down to `handMinCardWidth`, then overlap more), over a dark scrim on the board (`handScrim`; tap it to close). Every card is drawn at `handMaxCardWidth` and scaled, so opening and folding only move and scale cards (`handOpenMs`).
- In the open hand:
  - **tap** a card: the hand carousel in the spotlight (`HandView`), with Play / Equip buttons;
  - **drag sideways:** rearrange; the others make room, and your order is kept in the store (`handOrder`, UI only: the engine's hand never changes order; `orderedHand` puts new cards at the end);
  - **drag up** past the top of the fan (`handPlayLift`): the hand folds back onto the shelf so the board is clear, and the held card shrinks a little (`handDragScale`) and casts a shadow on the board (`heldShadow`). A card with targets (equipment) selects itself like Equip (`selectedHand`: its targets glow, the rest dims) and the board scrolls to the zone holding them; let go on a glowing card to play it there. Over one, that card grows and glows gold, the hint says "Let go to equip it" and the held card shrinks and turns see-through (`dropHoverHeldScale`, `dropHoverHeldOpacity`) so the target shows under it. A design card plays when you let go anywhere on the board. A card that can't be played says so and comes back. Dragging back down over the folded hand ("Drop here to keep it") opens the hand again with the card back in arrange mode, so you can put it anywhere in the hand (or drag up again); letting go anywhere else gives the card back. Either way the board returns where it was.
- Drop targets: board cards register their view by id (`registerDropTarget` in `src/ui/dropTargets.ts`); a drag measures where its valid targets are, again once the board has scrolled.
- Web: pictures can't be dragged (`_layout.tsx`), since the browser's own image drag cancels the gesture.
- **Drawing:** a drawn card first makes room at the right end (`drawArrangeMs`), then slides in from the right (`drawFlyMs`). `store.drawQueue` lands one card at a time. A deal of several cards (the opening hand) comes in all at once: every card is already at its final spot and starts `dealStaggerMs` after the one before, flying `dealFlyMs`. Hand cards are keyed by game too, since card ids repeat between games.

## Moving your cards on the board (`Scenes.tsx`, `Grab.tsx`)

- Your pantheon and battlefield cards (and a face-up oracle card you may discard) can be picked up: move a finger `boardDragSlop` px on one (a still tap or a long-press works as before; the click a browser sends after a drag is ignored). The card lifts out of its row and is drawn over the whole scene (both halves), so it can travel up into the enemy's. It casts a shadow on the board while held (`heldShadow`, the same as a held hand card).
- **Rearrange:** the other cards in the row make room where it would go (`FitGrid`'s `slotOf`: the cards stay in the same order as children and glide, `slotGlideMs`, to their places); let go to keep the new order. The order is yours only (`boardOrder` in the store, like `handOrder`; the engine's order is unchanged) and resets each game.
- **Discard from an oracle:** during your Distribution, a face-up oracle card the rules let you discard (no POWER on it, once a turn) can be dragged the same way: the top half becomes a dark zone ("Drag up here to discard it"); over it the card fades and letting go dispatches `discardOracle`. The card view's Discard button still works.
- **Send to battle:** during Assignment, a pantheon card that can be assigned shows the enemy's half as a red zone ("Drag up here to send it to battle"); over it, it reads "Let go…" and the card glows red; letting go dispatches `assign`. Tapping the card and picking "Send to battle" still works.

## Who decides what's possible (`interactions.ts`)

`cardActions`, `activeCards`, `choiceOptions`, `handTargets`, `usableGear`, `oracleAction`, `mainButton` and `actionLabel` turn the engine's `legalActions` into what the board shows. Components never check rules themselves.

## Skia (shaders)

- `@shopify/react-native-skia` draws effects plain views can't. Today: the board's ember trails and battle clash (below), and the event burn (`src/ui/burn/FireCanvas.tsx`), a shader that draws the card (frame color and art) and eats it along a ragged noise front, browning ahead of it, glowing orange to yellow at it, with a few sparks behind. Each card always burns the same way (start edge and pattern from its id, `burnSeed()` in `burn/noise.ts`). Until the fire starts (and until Skia has loaded the picture), the normal `CardFace` covers the canvas, so the card looks like every other card and never shows a blank frame. A card without art burns in its mythology color.
- **The board's effects** (`src/ui/fx/FxCanvas.tsx`): one canvas over the whole board, because the web allows only about 16 WebGL canvases at once (so never one per card). It's for effects that don't belong to a card:
  - **ember trails** behind cards flying off the oracles (`emberRate`). Each `DeployFlight` registers an emitter that says where it is from its own animation (its starting spot, measured once from an unmoving anchor view, plus the same lift and scale as the flight): on phones, measuring the flying view wouldn't see the native-driver animation;
  - the **battle clash**: when the two totals meet, `TurnEndShow` calls `burst()` at the line and the canvas draws sparks flying out mostly along the line (`clashSparks`). A `shatter` burst blows a total apart like a planet hit head-on: glowing orbs (lightened mythology color) and spinning badge shards burst from its rim, most of them thrown the way it was hit.
  - **meditating**: when a character tires and gains POWER in the same update (that's meditating, for both players), its `CardToken` measures itself and calls `burst()`; a point of light in its mythology color (lightened toward white, so it shows over its own half's fog) swirls a little more than a turn around its POWER badge, closing in (`meditateSwirlMs`, `meditateSwirlRadius`), and the badge pulses once (`meditatePulseMs`), along with the +2 float. The badge is found on the tired card's smaller, leaning face (`tiredScale`, `tiredTiltDeg`). The user picked this from three tried (a calm aura of rings, this swirl around the whole card, sparks drawn into the badge) and asked for the smaller swirl around the badge.
  - Embers stay inside their board half: each `ZoneStrip` registers its (unmoving) view as a clip (`ClipContext`). Smooth and soft, not pixel. It runs only while something moves. `registry.ts` holds what to draw and never imports Skia, so any component can use it before Skia loads; `BoardFx` loads the canvas after `loadSkia()`.
- **The board's background** (`src/ui/fx/Backdrop.tsx`, `BackdropCanvas.tsx`): one canvas behind the scene and the hand shelf. Each side's mythology icon (`MYTH_ICONS`, traced into an outline that keeps its pixel steps) sits in the middle of its half in the mythology's color, facing its player: yours upright, the opponent's upside down. Over it, slow fog in each side's mythology color drifts sideways and stars twinkle, with a soft vignette. The icons are placed by the scene's height, so they don't move although the canvas reaches down under the hand. It only drifts, so it redraws `backdropFps` times a second. Tunables: `backdropFogPatches`, `backdropFogAlpha`, `backdropFogBlur`, `backdropStars`, `backdropIconWidth`, `backdropIconHalfHeight`, `backdropIconLine`, `backdropIconAlpha`. The user picked this from five tried looks (minimal glow, ambience, each half as its pantheon's world, each scene as a place, a stone table) and asked for the icon.
- Phones: built into Expo Go, nothing to load.
- Web: Skia needs its engine, `canvaskit.wasm` (8 MB, about 3 MB compressed), downloaded once the first time something needs it (`loadSkia()` in `src/ui/skia.web.ts`). `npm run skia:web` copies it into `public/` (git ignores it; `npm run deploy` runs it). Code that imports Skia must only run after `loadSkia()`: `EventBurn` requires `FireCanvas` lazily and shows the plain card until then.

## Web version

`src/app/_layout.tsx` stops long-press text selection and the browser's long-press menu everywhere. Text boxes and `<Text selectable>` (the room code, so it can be copied) are the exceptions. The phone app doesn't need this: text isn't selectable there unless marked `selectable`.

## Testing the UI

- Run `npm test`, `npx tsc --noEmit` and `npx expo lint`.
- **Screenshots:**
  1. Build the web version: `npm run skia:web`, then `npx expo export -p web --dev --output-dir <dir>`. Serve `.wasm` files as `application/wasm`.
  2. Drive it with Playwright. The dev build exposes the store as `globalThis.__mythsGame`: call `getState().startGame(setup, seed)`, `setState({ game })` and `dispatch(action)`. `globalThis.__mythsPlayMe()` plays your side with the bot's choice (false when it isn't your move), to film whole games. To test one situation, set it up directly instead of playing until it happens: `globalThis.__mythsBattle([5], [3])` puts plain characters with those ATTACK numbers (yours, then the opponent's) on the battlefields and fights the battle at once (win, tie, loss, a full board…). Fast animations (the deploy flight) are easier to catch by slowing `Date.now`, `performance.now` and `requestAnimationFrame` times in an init script.
  3. In this WSL setup Chromium needs `libnss3`, `libnspr4` and `libasound2` extracted with `apt-get download` + `dpkg -x`, then passed via `LD_LIBRARY_PATH`.
- **On a phone:** run `npx expo start --tunnel --go`, then open the `exp://` link in Expo Go.
