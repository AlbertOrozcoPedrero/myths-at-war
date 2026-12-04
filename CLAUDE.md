@AGENTS.md

# Myths at War

1-vs-1 turn-based mythology card game for phones (Expo + React Native + TypeScript, pixel-art style).
**Start every chat by reading `docs/status.md`** (what's done, what's next), then the doc for the area you're touching:
- Rules: `docs/game-mechanics.md`
- How the board works (scenes, banners, show steps, animations): `docs/ui.md`
- Portrait layout storyboards: `docs/portrait-layout.md`
- Online play, relay and deploying: `docs/online.md`

## Structure
- `src/engine/` — pure TypeScript game engine. No React, no Math.random (use `rng.ts`), no I/O.
- `src/ui/` — React Native screens and components.
- `src/config.ts` — every tunable value. Never hard-code numbers elsewhere.

## How we work
- Effects are centralized and reusable; never write card-specific code.
- Build one step at a time and commit as each piece is finished.
- Verify with tests (`npm test`), typecheck (`npx tsc --noEmit`), bot-vs-bot simulations and screenshots before calling something done.
- Explain changes in plain language.
- Show the user (screenshots or Expo Go) before committing.
- **Keep the docs current, in the same commit as the change**: rules in `docs/game-mechanics.md`, board/UI in `docs/ui.md`, and `docs/status.md` (done / next / open questions). A new chat must be able to pick up any task from the docs alone, without this chat's history.
- If a card effect or rule is unclear, ask the user; don't assume. Record the answer in `docs/game-mechanics.md`.
