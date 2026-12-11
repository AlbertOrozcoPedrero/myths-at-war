# Card art

How card illustrations are made and what they must look like. Status (what is done, what is missing) lives in `docs/status.md`.

## Pipeline

Claude makes the art itself by driving ChatGPT (the user's free plan) in Chrome with the Claude in Chrome tools. **Always one fresh ChatGPT chat per mythology, without asking the user**: also for a few leftover cards or redos, and never mix two mythologies in one chat. The first message carries the style guide with only that mythology's palette, so ChatGPT doesn't get confused. (A chat that already holds that mythology's style guide may be continued.) Order: the prebuilt deck's gods-deck cards first, then its design-deck cards (`src/data/decks.ts`), then the rest of the mythology.

**Setup (once per mythology)**

1. Write the mythology's palette under "Mythology palettes" below if it is missing.
2. List its cards and what each one is: `node -e` over `src/data/cards.json` (`cards[]` has `id`, `code`, `name`, `kind`, `traits`, `effects[].text`, `flavor`), or read `scripts/cards/card-index.md`. Plan batches of four in deck order; a card whose `assets/cards/<id>.jpg` exists is done. Art files are always named by the card's permanent internal `id` (`odin.jpg`), never by its catalog code (NC0001), which changes when cards are added.
3. Build the style reference: `node scripts/card-art/style-ref.js <scratchpad>/style-ref.jpg` (four Japanese gods).
4. In Chrome, open `https://chatgpt.com/` (a new chat). Upload the reference with `file_upload` on the "Adjuntar fotos" file input, then type the first message: the style guide below with the mythology's palette line filled in, plus one sentence: "The attached image shows four finished cards from the game: it is the STYLE REFERENCE for rendering, lighting and detail level; match that rendering, do not copy its subjects." Composer: the textbox "Pregunta a ChatGPT" (the UI is in Spanish); Enter sends, so the message must be one paragraph without line breaks.
5. Wait for "Ready", then paste `scripts/card-art/chatgpt-helpers.js` into the javascript tool on that tab and run `await window.__dlNew('x', true)`.

**Each batch**

1. Type "BATCH <n> (<mythology>, ...). TOP-LEFT (<kind>): NAME, scene... TOP-RIGHT: ... BOTTOM-LEFT: ... BOTTOM-RIGHT: ..." and press Enter. Say each card's role (god, mortal, creature, place, object, event, action) and its pose; vary facing direction and camera angle across a batch.
2. `await new Promise(r=>setTimeout(r,5000)); await window.__poll('<prefix><nn>', <n>)`; repeat on WAIT. DONE means the PNG is in the Windows Downloads folder (`/mnt/c/Users/orozc/Downloads`).
3. `scripts/card-art/take.sh <prefix><nn> TL TR BL BR` (internal ids like `odin`, or catalog codes like NC0001: `split.js` turns codes into ids), then look at the preview it prints (Read the jpg). Redo a cell if it has text, gore or is off-style. Send the next batch while reviewing to save time.
4. ChatGPT sometimes shows two options ("¿Qué opción prefieres?"): pick the better one with "Prefiero esta opción", then poll again.
5. STOP or a message about "cuota" means the daily quota is gone (it says when it comes back, about 24 hours later). Wrap up with what you have.

**Wrap up**

1. `cp ~/.cache/myths-art/out/*.jpg assets/cards/ && node scripts/card-art/map.js` (regenerates `src/ui/cardArt.ts`).
2. `npx tsc --noEmit` and `npm test`.
3. `npx expo start --web --port 8081`, open `http://localhost:8081/collection`, filter by the mythology, screenshot, and send the screenshots to the user before committing. Stop the server afterwards.
4. Update `docs/status.md` (card art counts and missing cards) in the same commit; commit; ask before pushing. Close the Chrome tab.

The free ChatGPT plan makes about 20-26 images a day; one mythology (about 18 grids) fits in a day. If the style drifts toward smooth painting, start the next batch with: "keep it clearly PIXEL ART (chunky visible pixels, 1-px dark outlines, dithering, flat colors)".

Tools by hand: `scripts/card-art/split.js <out dir> <image.png> TL TR BL BR` cuts a grid (one id for a single image; `A+B` writes the same art for a variant print); `take.sh` wraps it.

## Style guide (first message of every art chat)

> You are the pixel artist for "Myths at War", a card game where mythologies fight. I will send batches of card illustrations; every image must follow this style guide exactly so the whole set looks like one game.
>
> FORMAT: every image is a 2x2 GRID of four separate card illustrations. Canvas 1536x1024 landscape, split into four equal 768x512 cells (3:2 landscape each), separated by a thin solid pure-black gutter. No frames, labels or borders. Each cell is a complete, independent illustration. Keep each cell's main subject centered and fully inside the middle square of that cell (the game crops the sides on small portrait cards, so the left and right edges of each cell are only background).
>
> STYLE: 16-bit era (SNES/GBA) fantasy pixel art look: bold silhouettes, 1-pixel dark outlines on figures, hand-placed dithering for shading, strong rim light, limited palette with flat color areas, dark moody backgrounds that make the subject pop, one clear light source. Characters are heroic and iconic, readable at thumbnail size (the card on screen is about 60 px wide), faces simple but expressive.
>
> VARIETY OF POSES (important): do not draw every character in the same three-quarter stance facing right. Mix it up across the set: some facing left, some facing the viewer head-on, some in profile, some in action (striking, casting, leaping, riding, drawing a bow, mid-dance, kneeling, flying), some calm and regal, varied camera angles (low angle looking up, over the shoulder, close-up portrait, full body). Objects, runes, events and actions: show the idea as one strong, centered image (an object, a symbol, or a dramatic scene). Original designs drawn from mythology itself, not based on any film, comic, game or existing franchise character designs, and not copying famous paintings.
>
> RENDERING (same for every card, so the whole set looks like one artist made it): uniform pixel size across the image (no mixed resolutions), about 24 colors per image, 2-3 tone dithered shading, warm key light from the upper left plus a cool rim light on the subject's edge, the subject is the brightest and most detailed thing in the cell, backgrounds simpler, darker and lower in contrast. Night scenes: deep indigo sky with the mythology's accent color glowing.
>
> GODS (important): gods and goddesses must look divine and larger than life: ornate regalia, a halo, sun disc, rays or divine glow, their power visibly around them (lightning, fire, water, light), filling the frame, camera slightly below them. Most are majestic and composed (serene or stern), but a war god can be shown in full battle fury, like a storm god roaring with his hammer raised. Mix both across a mythology. Mortals, heroes and creatures can be anything from calm to mid-action.
>
> MYTHOLOGY PALETTES: (paste the lines for the mythologies in this chat, from the list below)
>
> NEVER: no text, letters, numbers, card frames, UI, watermarks or signatures; no photorealism, no 3D render look, no painterly smoothing; no gore (sacrifice themes are shown symbolically: altars, obsidian, offerings, glowing energy). After each batch, list the four names by position. Reply "Ready" and wait for Batch 1.

## Mythology palettes

Each mythology keeps the same shared style but its own colors and motifs, so a card's mythology reads at a glance.

- **Norse:** icy blues, steel grey, aurora green, gold accents, runes glow cyan.
- **Japanese:** vermilion, crimson, indigo, gold, ink black and sakura pink; shrines, torii, waves and clouds.
- **Greek:** marble white, Aegean blue, olive green, bronze and gold, terracotta and black-figure pottery accents, warm Mediterranean light.
- **Aztec:** jade green, turquoise, obsidian black, gold, deep red and ochre, quetzal-feather greens, stepped stone temples and codex-style patterns.
- **Egyptian:** lapis-lazuli blue, turquoise faience, gold, sandstone ochre, Nile green, kohl black, white linen, carnelian red; night skies deep indigo with gold stars. Motifs: sun disc, wings, ankh, scarab, lotus and papyrus columns, pyramids, the Nile and dunes, temple walls with carved decorative reliefs (ornament only, no readable glyphs). Animal-headed gods have noble, stylized heads (falcon, jackal, ibis, lioness, cat) on human bodies, with broad gold-and-lapis collars and their proper crowns.
- **Cthulhu (the Great Old Ones):** abyssal teal and sickly sea-green, deep violet and bruise purple, bone white, tarnished brass, ink black, eerie bioluminescent cyan glows; yellow only for Hastur and the Yellow Sign. Motifs: cyclopean non-Euclidean architecture, sunken cities, tentacles, alien stars and strange moons, fog-bound 1920s New England towns, old libraries and gas lamps. Great Old Ones are colossal and cosmic, often only partly seen (rising from fog, sea or sky), scale shown by tiny humans or ships; horror comes from scale and atmosphere, never gore. Mortals are 1920s scholars, dreamers, madmen and robed cultists.
- **Hindu:** saffron and marigold orange, lotus pink, peacock blue and teal, deep indigo, emerald, rich gold, vermilion red; temple-sculpture detail. Motifs: lotus flowers, temple gopurams with carved tiers, the Ganges and ghats, Himalayan peaks, oil lamps (diyas), garlands, conch, chakra discus, trident, cosmic ocean and starfields. Gods follow their traditional iconography (Vishnu and Krishna blue-skinned, several arms where tradition gives them, proper attributes and mounts), drawn with reverence because this is a living religion: divine, radiant and dignified, never comic. Fierce forms (Kali, Durga in battle) are powerful and protective, with symbolic fury (flames, weapons, a defeated demon shown as a shadow), never gore or severed heads.
- **Celtic:** moss and emerald green, slate grey, misty silver-blue, heather purple, peat brown, bronze and gold (torcs, brooches), bonfire orange; soft cold light through mist. Motifs: interlaced knotwork and spirals (ornament only), standing stones and dolmens, misty hills and lakes, sacred oak groves with mistletoe, ravens, stags, wild seas and green islands, hill forts and roundhouses; for the Arthurian cards (Arthur, Lancelot, Tristan, Merlin, Camelot) early-medieval British armor and castles, original designs, not based on any film or illustrated edition.
- **Voodoo (Haitian Vodou):** midnight indigo and black, candle gold and rum amber, Ghede purple, bone white, Caribbean turquoise sea, bougainvillea magenta, iron grey and Ogoun red; warm candlelight against deep night. Motifs: crossroads at night, cemetery crosses and tombs, candles and offerings, drums, sequined ritual flags, vèvè chalk patterns on the ground (ornament only, no letters), the sea and fishing boats, palm trees, Port-au-Prince rooftops, bayou mist. The Loa are spirits of a living religion, drawn with dignity, not as Hollywood "voodoo" horror: Papa Legba an old man with a cane and straw hat at the crossroads, Baron Samedi in top hat, black tailcoat and skull face paint, Maman Brigitte in her wedding dress, Damballa as a great white serpent, Erzulie Freda in pink with jewels and hearts, Ogoun an iron-armed warrior in red, Agwe on the sea. Zombies, curses and soul cards are eerie and symbolic (shadows, chains, glowing spirits), never gore.
- **Sumerian (Mesopotamian):** sun-baked mudbrick ochre and clay tan, lapis-lazuli blue, gold and carnelian red, bitumen black, date-palm and reed green, Euphrates teal; dusty golden daylight and starry desert nights. Motifs: stepped ziggurats, city walls with blue glazed-brick gates and striding lions and dragons (ornament only, no cuneiform or readable signs), winged bulls with human heads, rivers with reed marshes and boats, cylinder-seal style patterns, eight-pointed stars, horned crowns of the gods. Gods wear tiered horned crowns, long curled beards for the male gods, flounced wool robes and ornate collars; underworld gods in dusky violet and ash grey. Original designs from the reliefs and myths, not any film or game look.
- **Gray (no mythology: the modern world where the myths return; also the neutral cards):** steel and concrete grey, night-city indigo, sodium-orange streetlamps, neon cyan and magenta signs, military olive drab, searchlight white, newspaper sepia, The Order's crimson and black with candle gold; the Atlanteans in sea-glass teal, pearl and silver. Motifs: present-day cities and real landmarks at night (shapes only, no signs or text), news helicopters and searchlights, soldiers and tanks facing giant mythic beings, secret-society halls with candles, robes and masks, gothic castles and graveyards for the monster cards. The classic monsters (Franky, Vladimir, Garou, Mummy) are original designs drawn from the old novels and legends, not the famous film looks (no flat-topped head with neck bolts, no film-studio Dracula cape-collar look). Newspapers and NEWS cards show blank or blurred columns, never readable headlines.
- Other mythologies: write their palette here before their first batch.

## What makes a good god card

The Japanese gods are the reference (Amaterasu, Ame-no-Mi-Kurami, Takami-Musubi, Inari): calm faces, open-palm gestures, a halo or rays behind the head, rich robes, the figure filling the frame. War poses are fine too when they fit the god (Thor roaring with Mjolnir raised is a good card); what matters is that a god looks divine and powerful, not ordinary.

## Rules learned

- Keep prompts original: ChatGPT refused one that echoed Hokusai's Great Wave.
- Sacrifice and death themes stay symbolic (altars, obsidian, offerings, glowing energy).
- ChatGPT sometimes returns two versions of a batch; keep the better one.
- A whole mythology (73 cards, 19 images) fit in one day's quota with the Egyptian chat; Cthulhu (72 cards, 20 images) too.
- Check that each subject sits in the middle of its cell: two Cthulhu cells put the figures at the edges (cropped on small cards); a single-image redo saying "EXACTLY IN THE CENTER ... the left and right thirds are only background" fixed them.
- For a lone card, ask for "ONE single illustration filling the whole canvas, not a grid"; `split.js` takes a single id.
- Ask for no text: one card (Sphinx's Riddle) came back with "?" marks.
- Books and manuscripts get fake script on their pages (Hindu Codes did): ask for them closed or with BLANK pages, "no writing, no squiggles".
- When ChatGPT offers two options, cut the one you prefer: `touch` its PNG in Downloads so `take.sh` takes it as the newest.
- Floating clocks come back with Roman numerals (Voodoo City of Kapko): for timeless or time themes ask for empty hourglasses, "no clock faces, no numerals".
- Voodoo (44 cards, 11 images plus one redo) took one sitting; the Loa came out dignified with the palette's depiction notes, and Ghede and Baron Samedi stay apart by color (purple coat vs black tailcoat).
- Hindu (40 cards, 11 images) took one sitting; Linga and Yoni were drawn as temple shrine scenes (a garlanded stone lingam in a sanctum; a cave-spring shrine), reverent and abstract.
- In an old chat, `__dlNew` can pick up older images that load lazily while scrolling (Celtic batch 17 downloaded six earlier grids with it). If `__poll` returns several files, keep the one whose size is new, delete the rest from Downloads and `touch` the right one before `take.sh`.
- Don't add a wait before `__poll` longer than a couple of seconds: its eight rounds already use most of the tool's 45 s limit.
- Japanese and Greek finished on 2026-12-11; Greek got its own chat because the old one mixed Greek and Aztec.
- `split.js` with `-` for a cell skips it, but `take.sh x - - - -` (to preview a grid with alternates before choosing) leaves a stray `-.jpg` in `out/`: delete it, then cut the chosen cells with `node scripts/card-art/split.js ~/.cache/myths-art/out <raw png> <ids or ->`.
- For a lone card, a 2x2 with two versions of each of two cards costs the same as a single image and gives a choice (used for Aztec, Egyptian, Hindu Holi, gray Maneki Neko and Pain and Life).
- On 2026-12-12 ChatGPT warned that the file library is full ("Tu biblioteca de archivos está llena"); chats still work, but new uploads aren't kept in the library.
