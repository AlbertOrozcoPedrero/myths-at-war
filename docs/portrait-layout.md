# Board layout (portrait first)

The board is built for one hand on a phone. The guiding rule: **the screen shows the scene the current phase is about, full screen, and nothing else competes for space.** Everything else is one tap away.

## Frame

```
┌───────────────────────────────┐
│ Opponent: pantheon · reserve  │  top bar (fixed)
│ hand count · turn             │
├───────────────────────────────┤
│ [Oracles] [Pantheons] [Battle]│  scene switcher (• = phase's scene)
├───────────────────────────────┤
│ target banner (only when      │
│ choosing a target)            │
├───────────────────────────────┤
│                               │
│   opponent half               │
│ ───────────────────────────── │  scene (fills the rest)
│   your half                   │
│                               │
├───────────────────────────────┤
│ hand shelf (fanned edges)     │
├───────────────────────────────┤
│ You: reserve · phase · [Main] │  bottom bar (fixed)
└───────────────────────────────┘
```

- **Top bar:** opponent's pantheon, reserve, hand count, turn number.
- **Bottom bar:** your reserve, the phase name and the **main button** (Confirm / Pass / Back).
- **Hand shelf:** a fanned row of card edges. Taller in phases where you can play cards. Drag up to see the full hand.

## Scenes

Each scene is full screen and always has the **opponent on top, you on the bottom**, so positions never change meaning.

| Scene | Opponent half | Your half | Home scene for |
|---|---|---|---|
| **Oracles** | their oracles | your oracles | Distribution |
| **Pantheons** | their pantheon | your pantheon | Power offer, Who starts, Influence, Assignment, Reorganization |
| **Battlefield** | their army | your army, totals in the middle | Confrontation, Resolution |

Later: a **Records** scene (discards, deck counts, log).

### Navigation

- The current phase sets the **home scene**; the board shows it automatically when the phase changes.
- The scene switcher (tap) moves to another scene to look around. (No swipe: it got in the way while playing.)
- Away from home, the main button becomes **Back** and returns to the home scene.

### Targeting

When an action or ability needs a target, the board **travels** to the scene that holds the valid targets:

1. A **target banner** shows the source card, the prompt ("Choose one of your oracles") and **Cancel**.
2. Valid targets are highlighted; everything else is dimmed and not tappable. Scene switching is locked.
3. After the choice (or Cancel), the board travels back to the home scene.

The same mechanism covers every choice the engine asks for: event choices during the reveal, discard and deck searches, battle results. Effects never get custom UI.

Travel is a scroll: the board is one column (opponent's oracles, pantheon, battlefield, then yours mirrored), so moving between scenes scrolls both halves at once toward the new zone, the middle line staying put. See `docs/ui.md`, Screen layout.

## Fitting any number of cards

Oracles and pantheons can hold any number of cards (4 oracles is only the start). One **fit rule** sizes every zone:

- Given the area, the card count and the card shape, try every column count and keep the layout with the **largest card** that fits, capped at a max size.
- Cards show less detail as they shrink:
  - large: art, name, STRENGTH and POWER, equipment badges;
  - medium: art, STRENGTH and POWER;
  - small: STRENGTH only (POWER as a pip).
- **Tired** cards are dimmed (and turned sideways when large enough).
- **Oracle piles** show the top card (or face-down back), a stacked edge for depth and the number of cards left.
- **Card text never shows on the board.** Tapping a card opens the full card view with its text, stats and attachments.

## Landscape

The same scenes, laid out side by side: opponent on the left, you on the right, the hand shelf along the right edge and the bars as side rails.
