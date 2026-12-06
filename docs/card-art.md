# Card art

How card illustrations are made and what they must look like. Status (what is done, what is missing) lives in `docs/status.md`.

## Pipeline

1. In ChatGPT, open a new chat per mythology (keeps its style in context), attach a 2x2 of finished god cards as a style reference (the Egyptian chat used Amaterasu, Ame-no-Mi-Kurami, Takami-Musubi and Inari: JC001, JC004, JC006, JC015), and send the **style guide** below as the first message (it answers "Ready").
2. Send one batch per message: a 2x2 grid of four cards, named by position (TOP-LEFT, TOP-RIGHT, BOTTOM-LEFT, BOTTOM-RIGHT), each with the mythology in brackets and a short scene description that says the pose.
3. Download the image, then cut it: `node scripts/card-art/split.js <out dir> <image.png> TL TR BL BR` (card ids; one id for a single image; `A+B` writes the same art for a variant print).
4. Copy the JPEGs to `assets/cards/` and run `node scripts/card-art/map.js` (regenerates `src/ui/cardArt.ts`).

The free ChatGPT plan makes about 25 images a day. If the style drifts toward smooth painting, start the next batch with a reminder: "keep it clearly PIXEL ART (chunky visible pixels, 1-px dark outlines, dithering, flat colors)".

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
> GODS vs MORTALS (important): gods and goddesses are divine and stoic: calm, composed faces (serene or stern, never shouting, grimacing or snarling), dignified upright posture, often frontal or near-symmetrical, a halo, sun disc, rays or soft divine glow behind the head, ornate regalia, filling more of the frame, camera slightly below them. Their variety comes from gesture, the object they hold, facing direction and camera angle, not from frantic action. Mortals, heroes, warriors and creatures can be dynamic: mid-strike, leaping, shouting, running.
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
- Other mythologies: write their palette here before their first batch.

## What makes a good god card

The Japanese gods are the reference (Amaterasu, Ame-no-Mi-Kurami, Takami-Musubi, Inari): calm faces, open-palm gestures, a halo or rays behind the head, rich robes, the figure filling the frame. Thor and Huitzilopochtli shouting mid-action read as warriors, not gods; avoid that for gods from Egypt on.

## Rules learned

- Keep prompts original: ChatGPT refused one that echoed Hokusai's Great Wave.
- Sacrifice and death themes stay symbolic (altars, obsidian, offerings, glowing energy).
- ChatGPT sometimes returns two versions of a batch; keep the better one.
- A whole mythology (73 cards, 19 images) fit in one day's quota with the Egyptian chat.
- For a lone card, ask for "ONE single illustration filling the whole canvas, not a grid"; `split.js` takes a single id.
- Ask for no text: one card (Sphinx's Riddle) came back with "?" marks.
