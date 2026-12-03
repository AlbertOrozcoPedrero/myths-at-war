@AGENTS.md

# Myths at War

1-vs-1 turn-based mythology card game for phones (Expo + React Native + TypeScript, pixel-art style).
Full rules: `docs/game-mechanics.md`. Portrait layout storyboards: `docs/portrait-layout.md`. Online play, relay and deploying: `docs/online.md`.

## Structure
- `src/engine/` — pure TypeScript game engine. No React, no Math.random (use `rng.ts`), no I/O.
- `src/ui/` — React Native screens and components.
- `src/config.ts` — every tunable value. Never hard-code numbers elsewhere.

## How we work
- Effects are centralized and reusable; never write card-specific code.
- Build one step at a time and commit as each piece is finished.
- Verify with tests (`npm test`), typecheck (`npx tsc --noEmit`), bot-vs-bot simulations and screenshots before calling something done.
- Explain changes in plain language.
