# Online play and the web version

Live at **https://myths-at-war.myths-at-war-relay.workers.dev** (Cloudflare Workers, free plan).

## How it works
- One phone **hosts**: it runs the game engine and owns the real game state (player 0).
- The other phone **joins** with the 6-character code (player 1). It sends its moves to the host and shows the states the host sends back.
- Before sending, the host turns the state into the guest's view (`src/online/view.ts`): cards the guest can't see become hidden cards (the host's hand, both decks, face-down oracle cards, the host's secret offer and what it is choosing from), and the RNG is dropped.
- The **relay** (`relay/src/index.ts`) only passes messages between the two phones, one Durable Object room per code. It never reads them. It also serves the web version of the app.
- Both sides reconnect on their own. If the host's app is closed, the game is lost (the state lives on the host phone).

## Deploying
Needs `npx wrangler login` once on this computer (already done), then:

```bash
npm run deploy
```

This copies Skia's web engine into `public/` (`npm run skia:web`), builds the web version into `relay/public` and uploads the Worker and the web files together.

## Testing locally
```bash
npm run skia:web
```
```bash
npx expo export --platform web --output-dir relay/public
```
```bash
cd relay && npx wrangler dev --port 8787
```
Open http://localhost:8787 in two browser windows. The phone app can use a local relay with `EXPO_PUBLIC_RELAY_URL=ws://<computer-ip>:8787`.

## Free plan limits
100,000 requests a day (each WebSocket message counts as 1/20 of a request); idle rooms cost nothing. Plenty for friends playing.
