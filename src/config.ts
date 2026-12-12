/**
 * All tunable game values live here. Engine and UI code must read from this
 * file instead of hard-coding numbers. See docs/game-mechanics.md.
 */
export const CONFIG = {
  /** Deck building (§2). */
  deck: {
    godsDeckSize: 20,
    designDeckSize: 30,
    maxCopies: 2,
    maxUniqueCopies: 1,
    /** Cards with these traits count as UNIQUE in deckbuilding (1 copy each). */
    oneCopyTraits: ['GOD', 'GODDESS'] as string[],
    /** At most this many cards with the trait in a deck, whatever their names. */
    traitTotals: { BATTLE: 2 } as Record<string, number>,
    /** Cards must come from this many consecutive ERAS. */
    consecutiveEras: 2,
  },

  /** Setup (§3). */
  setup: {
    oracleCount: 4,
    openingHandSize: 5,
    /** Secret POWER offer to decide who starts; added to the opponent's reserve. */
    offerMin: 1,
    offerMax: 4,
    /** Whether the offer also comes out of the offering player's own reserve. */
    offerPaidFromReserve: false,
  },

  /**
   * Distribution MOVES per turn (§4 phase 1). Index = turn number - 1;
   * turns past the end of the list use the last entry.
   */
  distributionMoves: [
    { active: 1, other: 2 },
    { active: 3, other: 4 },
    { active: 5, other: 5 },
  ],

  /** POWER a foreign character loses when it enters the pantheon. */
  foreignPenalty: 1,

  /** Influence (§4 phase 2). */
  meditatePower: 2,
  /** Consecutive passes that end an alternating phase. */
  passesToEndPhase: 2,

  /** POWER a character pays to move to the battlefield (§4 phase 3). */
  assignmentCost: 1,

  /** A tired fighter's STRENGTH is divided by this, rounded down (§4 phase 5). */
  tiredAttackDivisor: 2,

  /** Design cards each player draws during reorganization. */
  drawPerTurn: 1,

  /** Cards a player may keep at the end of the reorganization, after drawing (they discard down to it). */
  handLimit: 7,

  /** Reserve POWER that wins the game during reorganization ("GOD OF GODS"). */
  winPower: 30,

  /**
   * The bot scores each position and plays the move that scores best.
   * Values are in "reserve POWER" units: 1 POWER in your reserve is worth 1.
   */
  bot: {
    /** A character's STRENGTH, per point. Tired characters can't fight this turn: they count less until it ends. */
    attack: 1,
    tiredAttack: 0.5,
    /** A character's POWER up to its MAX POWER, per point. */
    power: 0.6,
    /** POWER above MAX POWER (it drops at the end of the turn but can pay costs now). */
    extraPower: 0.25,
    /** A resource in play. */
    resource: 3,
    /** A card in hand. */
    handCard: 0.1,
    /** POWER already placed on a card waiting in an oracle, per point. */
    oraclePower: 0.7,
    /** Expected share of the projected battle margin while the battle is being set up. */
    battleShare: 0.8,
    /** Random spread added to each score, so bot games differ. */
    noise: 0.2,
    /** A move must beat passing by this much to be played. */
    minGain: 0.05,
    /** Choices the bot answers ahead when trying a move (an ability asking for targets). */
    lookaheadDepth: 3,
    /** Reserve the bot keeps when putting POWER on its oracles, plus the margin the enemy board threatens. */
    reserveFloor: 5,
    /** Extra reserve it wants before building toward a card it can't finish this turn. */
    partialFloor: 5,
    /** POWER offered to decide who starts. */
    offer: 1,
  },

  /** Online play through the relay (relay/). */
  online: {
    /**
     * Relay address. Set EXPO_PUBLIC_RELAY_URL to use another one (e.g.
     * ws://<computer-ip>:8787 while testing with `wrangler dev`).
     */
    relayUrl: process.env.EXPO_PUBLIC_RELAY_URL ?? 'wss://myths-at-war.myths-at-war-relay.workers.dev',
    /** Letters in a game code; no 0/O or 1/I to avoid mix-ups. */
    codeLength: 6,
    codeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    /** Wait before reconnecting after the connection drops. */
    reconnectMs: 2000,
    /** Game log lines sent with each state. */
    logLines: 60,
    /** Bumped when the messages change, so mismatched app versions say so. */
    protocol: 2,
  },

    /** Board layout (docs/portrait-layout.md). Sizes are in density-independent pixels. */
  ui: {
    /** Card height ÷ width. */
    cardAspect: 1.4,
    /** A choice with more options than this shows a searchable list (Yoni names a card). */
    maxInlineOptions: 6,
    gridGap: 6,
    /** Fit rule: accept cards this fraction of the largest possible size to get fewer rows. */
    fewerRowsTolerance: 0.85,
    /** Largest card width per scene, so a few cards don't become huge. */
    maxCardWidth: { oracles: 88, pantheon: 76, battle: 88 },
    /** Moving between scenes: both halves scroll to the new zone at once, mirrored (ms). */
    sceneScrollMs: 450,
    /** Minimum card width for each detail level (below medium = small). */
    detailMinWidth: { large: 60, medium: 38 },
    /** Small cards (hand, board, collection): how far the corner badges sit in from the edges, as a fraction of the card's width. */
    cardBadgeInset: 0.008,
    /**
     * The number badges of cards on the board (pantheons, battlefield), by the Settings choice, as a multiple of the
     * normal size; never wider than `boardNumberMaxShare` of the card, so the two top badges never touch.
     */
    boardNumberScale: { normal: 1, large: 1.3, larger: 1.6, huge: 1.9 },
    boardNumberMaxShare: 0.47,
    /**
     * POWER / MAX POWER in one badge: split by a "/" line, each number centered in its half, this far from the middle
     * (share of the badge) along the diagonal, at this font size (share of the badge; one digit, then two).
     */
    badgeSplitOffset: 0.17,
    badgeSplitFont: 0.5,
    badgeSplitFont2: 0.37,
    /** The "/" line's thickness (share of the badge): thin. */
    badgeSplitLine: 0.02,
    /**
     * Trying out (the user's idea, 2026-12-11): a character's POWER as a ball of fire in the middle of its card
     * (`PowerOrb`, `powerOrbShare` of the card's width, its center `powerOrbY` down the card), the top right badge
     * showing MAX POWER alone. Off: POWER/MAX POWER split in the top right badge.
     */
    powerOrb: true,
    powerOrbShare: 0.3,
    powerOrbY: 0.5,
    /**
     * The soul fire around it (`assets/ui/soulfire.png`, `soulFireFrames` frames drawn by
     * `scripts/ui-art/soulfire.mjs`; keep the two in step): `soulFireWidth` times the orb wide, the orb in its round
     * base (`soulFireOrbY` of the frame from the top). It loops once every `powerOrbFlameMs` on one shared clock for
     * every orb; `powerOrbAnimated` off shows the first frame, still.
     */
    soulFireFrames: 12,
    soulFireWidth: 2.2,
    soulFireOrbY: 0.66,
    /** At 0 POWER the fire is nearly spent: grey, this much smaller, this faded. */
    soulFireSpent: 0.75,
    soulFireSpentOpacity: 0.7,
    /** The POWER number in the fire: font size as a share of `powerOrbShare` (one digit, two). */
    soulFireDigits: 0.95,
    soulFireDigits2: 0.75,
    powerOrbAnimated: true,
    powerOrbFlameMs: 1000,
    /** Largest width of a card in the spotlight. */
    spotlightMaxWidth: 340,
    /** Spotlight card, as fractions of its width: the name band, the corner badges and how far they sit in from the edges. The frame is as thick as the badges need to hide the inner corners. */
    spotlightNameBand: 0.075,
    spotlightBadge: 0.133,
    spotlightBadgeInset: 0.013,
    /** The ERA tab under a card's top-left badge (collection, deck builder and their spotlights): width and height as shares of that badge's size. */
    eraTabWidth: 1,
    eraTabHeight: 0.48,
    /**
     * Every card has a top-left badge, so all cards share one layout (the ERA always sits under it): cards with nothing
     * there (summons, equipment without STRENGTH, resources, events, actions) get an empty one in the card's color.
     */
    cardBadgeAlways: true,
    /** Share of the spotlight card's height (inside the frame, without the name band) given to the art; the effect box gets the rest. */
    spotlightArtShare: 0.65,
    /** Smallest size (fraction of normal) ability text shrinks to when a card's abilities don't fit its effect box. */
    spotlightMinTextScale: 0.7,
    /** How much mythology color tints a character's effect box (the rest is paper white). */
    spotlightWash: 0.22,
    /** Cards you can use or pick: one pulse of their white glow (ms), its faintest opacity, and how dim other cards get while you pick. */
    pulseMs: 1200,
    /** A tired card leans left: tilt (degrees, negative = left), size, and how dark it gets (0–1). */
    /** A change of a card's POWER floats up from its badge: how long (ms) and how far (share of the card's height). */
    powerFloatMs: 1100,
    powerFloatRise: 0.45,
    /** A card lifting out of an oracle (played, or a resolved event before it burns): how far up (card heights) and how much bigger. */
    liftRise: 0.12,
    liftScale: 1.1,
    /** A card played from an oracle: it lifts out glowing (deployLiftShare of the time), then flies deployRise card heights toward the middle line (up for you, down for the opponent) and fades out there. */
    deployFlyMs: 450,
    /** After cards fly off the oracles at the end of a phase, the board waits this long before scrolling on. */
    deployHoldMs: 200,
    /** Embers shed per frame by a card flying off an oracle (Skia, `FxCanvas`). */
    emberRate: 2,
    /** The battle clash (Skia): sparks flying out along the line when the two totals meet. */
    /** The loser's total blown apart: glowing orbs and badge shards (at full power). */
    shatterOrbs: 48,
    shatterShards: 20,
    clashSparks: 46,
    /** A character meditating (Skia): a light swirls into its POWER badge (radius as a share of the card's width), then the badge pulses. Together about as long as the +2P float (`powerFloatMs`), which shows right away. */
    meditateSwirlMs: 650,
    meditateSwirlRadius: 0.45,
    meditatePulseMs: 350,
    /**
     * The board's background (Skia, `Backdrop`): slow fog in each side's mythology color, twinkling stars, and each
     * side's mythology icon as an outline facing its player. Frames a second (it only drifts), fog patches per half,
     * their opacity and blur, stars, the icon's size (share of the board's width, capped by a share of a half's
     * height), its line width (px) and opacity.
     */
    backdropStepMs: 1000,
    backdropFogPatches: 4,
    backdropFogAlpha: 0.07,
    backdropFogBlur: 40,
    backdropStars: 50,
    backdropIconWidth: 0.5,
    backdropIconHalfHeight: 0.62,
    backdropIconLine: 3,
    backdropIconAlpha: 0.45,
    deployLiftShare: 0.2,
    deployRise: 1.6,
    tiredTiltDeg: -20,
    tiredScale: 0.86,
    /** A tired character's POWER fire doesn't lean: it stays upright, the flame this much smaller (the number keeps its size). */
    tiredOrbScale: 0.85,
    /** A crowded pantheon with at least this many characters moves its tired ones to a small back row at the far edge (0 = off). */
    tiredRowFrom: 0,
    /** A pantheon with at least this many characters is crowded: identical ones stack into one card with ×N. 16 is where, on a 390×844 phone, the cards would start shrinking (67 → 56 px wide). */
    crowdedFrom: 16,
    /** Card width in that back row (they overlap when there are more than fit across). */
    tiredRowCardWidth: 34,
    pulseLow: 0.3,
    dimOpacity: 0.3,
    /** How long a card takes to fade into the spotlight. */
    spotlightInMs: 180,
    /** Space between cards in a spotlight carousel. */
    /** The carousel's squares and buttons follow a swipe once the scroll has been still this long (ms). */
    spotlightSettleMs: 120,
    spotlightPageGap: 24,
    /**
     * Open hand (always one row): largest card width, how much of each card shows under the next, and the
     * smallest card width (past it, cards overlap more instead of shrinking).
     */
    handMaxCardWidth: 130,
    handOverlapShown: 0.62,
    handMinCardWidth: 84,
    /** Open hand: gap under it (px), how long it takes to open or fold (ms), and the scrim over the board. */
    handFanBottom: 14,
    handOpenMs: 220,
    handScrim: 0.72,
    /** Dragging a hand card: how far a finger moves before it's a drag (px), the card's size while held over the board (share of its full size), and how far above the open hand it must go to be played (px). */
    handDragSlop: 6,
    handDragScale: 0.7,
    handPlayLift: 24,
    /** Picking cards in your hand (a discard): a picked card stands this much higher. */
    handPickLift: 44,
    /** A card discarded from your hand floats up `handBurnRise` px above the hand (`handBurnFloatMs`), then lifts and burns like a resolved event. */
    handBurnRise: 40,
    handBurnFloatMs: 420,
    /** Holding a hand card this long (without moving) shows it big. */
    handLongPressMs: 420,
    /** A board card a dragged hand card is over: grows to this and glows gold; the held card shrinks to this share. */
    dropHoverScale: 1.1,
    dropHoverHeldScale: 0.85,
    dropHoverHeldOpacity: 0.7,
    /** The shadow a card casts on the board while you hold it (hand cards and board cards being moved). */
    heldShadow: '0px 18px 16px 2px rgba(0,0,0,0.9), 0px 6px 6px rgba(0,0,0,0.8)',
    /** A character going to battle leans toward the enemy by this share of its height. */
    /** Nudge of a badge's number (share of its font size, + is down) so the digits sit on the circle's center. */
    badgeDigitNudge: 0.06,
    /** The crossed swords over a card going to battle (`BattleMark`): share of the card's width. */
    battleMarkShare: 0.78,
    /** Board cards: moving a finger this far (px) picks the card up to rearrange (or assign). */
    boardDragSlop: 8,
    /** Board cards glide to a new place in this long (rearranging). */
    slotGlideMs: 180,
    /** Drawing a card: the hand first makes room at its right end, then the card slides in from the right edge (ms). */
    drawArrangeMs: 200,
    drawFlyMs: 380,
    /** A deal of several cards (the opening hand): each card starts dealStaggerMs after the one before and flies dealFlyMs. */
    dealStaggerMs: 110,
    dealFlyMs: 420,
    /** How long a hand card takes to glide to a new spot when the hand changes. */
    shelfMoveMs: 200,
    /** Main screen: the gods' stage height (share of the screen), each god's width (share; they overlap in the middle), the column's largest width. */
    homeStageShare: 0.6,
    homeGodWidth: 0.64,
    homeMaxWidth: 480,
    /** Test scenarios: the game's seed (the same every time), and the wait before a scenario's move or show plays. */
    testSeed: 4242,
    testRunDelayMs: 900,
    /** Main screen: a new god slides in homeSlide px from its outer edge. (Timing, cards and placement are in src/ui/home/homeShow.ts.) */
    homeSlide: 24,
    /** Main screen editor: zoom and timing steps of its − / + buttons. */
    homeEditZoomStep: 0.05,
    homeEditTimeStepMs: 250,
    homeEditFadeStepMs: 100,
    /** Card art width / height (all the art is 576x384); the editor zooms a god around its middle with it. */
    homeArtAspect: 1.5,
    /** Main screen: when a god's art starts below the top of the stage, its top edge fades in over this share of the stage height. */
    homeTopFade: 0.12,
    /** How long the banner naming a new phase stays up. */
    phaseBannerMs: 1000,
    /** The banner opening over the middle line, and collapsing back into it (ms). */
    phaseBannerOpenMs: 220,
    phaseBannerCollapseMs: 380,
    phaseBannerHeight: 84,
    /** The middle line of every scene: fixed, so it never moves between scenes. */
    phaseLineHeight: 34,
    /** Width of a card shown inside a choice (the top of your deck). */
    revealCardWidth: 220,
    /** Largest pantheon card in the who-starts choice. */
    startCardMaxWidth: 150,
    /** Screen height kept under a spotlight card: the gap, each button row, the carousel arrows, extra controls (deck editor). */
    spotlightGapSpace: 16,
    spotlightButtonSpace: 52,
    spotlightPagerSpace: 44,
    spotlightExtraSpace: 64,
    /** Fixed so the scene above never changes size between phases. */
    handShelfHeight: 52,
    /** Card width on the closed hand shelf (only the top shows). */
    shelfCardWidth: 52,
    /** Closed hand arch: degrees of tilt between neighbouring cards (largest), the outermost tilt, and how far cards drop per step out from the middle. */
    shelfFanStepDeg: 7,
    /** How much each shelf card hides under the next one (px). */
    shelfOverlap: 14,
    shelfFanMaxDeg: 24,
    shelfFanDrop: 2.2,
    /** Equipment behind a character: each card sticks out this fraction of the card's height above it; at most this many show. */
    /** The gold gem at a usable card's top (`UsableMark`): share of the card's width, at least this many px. */
    /** The crosshair on a card you may pick as a target: size (share of the card's width, at least `targetMarkMin` px), how much of it hangs below the card's bottom edge, its color. */
    /** The half of the board of the player who has to act glows white inside its edges: blur, spread (px), strength and fade (ms). */
    /** The first player's laurel wreath (assets/ui/laurel.png) behind their reserve badge: its size, as a multiple of the badge's. */
    laurelScale: 1.9,
    /** A favorite's star (collection, deck builder), as a multiple of the gold gem's size. */
    favoriteStarScale: 1.5,
    /** The deck builder's copy gems (filled = in the deck), as a share of the grid card's width. */
    deckPipShare: 0.075,
    actingGlowBlur: 22,
    actingGlowSpread: 2,
    actingGlowAlpha: 0.32,
    actingGlowMs: 260,
    targetMarkShare: 0.26,
    targetMarkMin: 14,
    targetMarkOver: 0.5,
    targetMarkColor: '#ff5a4a',
    usableGemShare: 0.16,
    usableGemMin: 8,
    /** A gem showing a count (abilities left) is this much bigger. */
    usableGemCountScale: 1.45,
    /** How much of the gem's height sticks out over the card's top edge (0 = its point on the edge). */
    usableGemOver: 0.25,
    /**
     * A character's chips (one for equipment, one for summons) sit on its right edge, anchored this far above its
     * bottom (share of its height): one chip alone sits at the bottom; with two, equipment is on top. The gap between
     * them is in chip-font sizes.
     */
    gearChipsBottom: 0.1,
    gearChipsGap: 0.25,
    /**
     * A character with equipment or summons that change its numbers: a blank card sticks out behind it, above it
     * (`gearCardPeek` of the card's height), lined up with it (`gearCardShift` of its width to the right: 0, the user's call 2026-12-11, it saves room), with the sum
     * of their STRENGTH (left) and MAX POWER (right) in badges `gearCardBadge` the size of the card's own.
     */
    gearCardPeek: 0.17,
    gearCardShift: 0,
    gearCardBadge: 0.72,
    /** The digits in those badges, bigger than usual for their ring (the user's call, 2026-12-11). */
    gearCardText: 1.3,
    /**
     * Tapping a character fans its unit out over the board (`UnitFan`): its equipment and summons as cards
     * (`unitFanCardShare` of the character's width, at least `unitFanCardMin` px, at most `unitFanCardMax`), on an
     * arc that deepens with more cards (`unitFanArc*`, `unitFanTilt*`), overlapping as much as they must to fit the screen; a picked
     * one stays put while the rest dim. The fan opens over `unitFanInMs`.
     */
    unitFanCardShare: 0.9,
    unitFanCardMin: 54,
    unitFanCardMax: 84,
    /** The fan's arc: how far its end cards drop (share of a card's height) and tilt (degrees), per card, up to a max. */
    unitFanArcPerCard: 0.035,
    unitFanArcMax: 0.32,
    unitFanTiltPerCard: 2.2,
    unitFanTiltMax: 16,
    /** How dark the other pieces go while one is picked (0–1). */
    unitFanDimShade: 0.6,
    /** A card held on the board is drawn this much bigger; let go, it slides into its new place in this long. */
    dragLiftScale: 1.08,
    /** A hand card held over a target: corner brackets this share of the card's width long, this thick, this far out. */
    targetCornerShare: 0.22,
    targetCornerLine: 3,
    targetCornerGap: 3,
    /** The white edge round each bracket, and how faint a valid target's corners are until hovered. */
    targetCornerEdge: 1,
    targetCornerIdle: 0.4,
    dragLandMs: 180,
    unitFanInMs: 200,
    /** Width of the fan's button column (px): fits "Meditate", the longest label, and never changes with the labels. */
    unitFanButtonW: 86,
    /** Play log drawer: fraction of the screen width it covers, and its largest width. */
    logDrawerWidth: 0.82,
    logDrawerMaxWidth: 420,
    /** Play log: a line about cards shows the acting card's picture on the left and its targets' on the right (this wide, at most this many targets). */
    logThumbWidth: 26,
    logThumbsMax: 2,
    /** Pause before each bot move, so you can follow what it does. */
    botDelayMs: 650,
    /**
     * A card played or activated (`PlayShow`), once it has resolved: it slides in from the left edge to the middle of
     * the board's left side (`playInMs`), pulses with a white glow (`playPulseMs`; the targets' new
     * numbers show then), stays (`playStayMs`) and slides back out (`playOutMs`, as fast as it slid in). `playCardShare` of the board's
     * width, at most `playCardMax` px. Your own plays run at `playOwnSpeed` times these (1: the same as theirs, the user's call). Showing the targets is for later.
     */
    playInMs: 280,
    playPulseMs: 520,
    playStayMs: 650,
    playOutMs: 280,
    /** The show waits this much past a play's length for its animation to say it's done, before going on anyway. */
    playDoneSlackMs: 1500,
    playOwnSpeed: 1,
    playCardShare: 0.3,
    playCardMax: 130,
    /**
     * The battle (`TurnEndShow`): each army's total pops up at 0 (`clashInMs`), then each character's STRENGTH flies
     * off its card into it, row by row from the top, left to right, both armies at once (one every `clashStepMs`,
     * each flight `clashFlyMs`); after a pause the totals clash on the line.
     * The winner's total runs over the loser's (`clashRunMs`), counting down by the loser's STRENGTH, and carries the
     * margin into the loser's half, where it explodes (after `clashBoomDelayMs`, over `clashBoomMs`): that half shakes
     * (`clashShakeMs`, `clashShakePx`) and the margin flies to the changed reserve on its bar (`reserveFlyMs`; the bar
     * shows it for `reserveHitMs`). On a tie
     * both totals crack (`clashCrackMs`) and burst, and TIE stamps onto the line (`clashTieMs`). Then the result holds.
     */
    clashStepMs: 260,
    clashFlyMs: 420,
    clashShakeMs: 460,
    clashShakePx: 8,
    reserveHitMs: 1400,
    /** The bars above and below the board, kept thin (the field matters): height, the pantheon card's width, the reserve badge. */
    barHeight: 36,
    /** The PASSED chip on the middle line stamps in this fast. */
    passedStampMs: 320,
    /** Gap between the middle line and the PASSED chips / main button (above it for them, below for you). */
    passedChipGap: 8,
    barThumbWidth: 20,
    barBadgeSize: 26,
    clashInMs: 300,
    /** A dark veil over the board while the battle plays, so the numbers stand out: how dark, and its fade. */
    clashVeilOpacity: 0.6,
    clashVeilMs: 260,
    clashPauseMs: 750,
    clashMs: 360,
    /** The totals bouncing back off each other after the impact. */
    clashBounceMs: 380,
    /** Matched to the rush (`clashMs`), so the winner carries its speed straight through the line. */
    clashRunMs: 600,
    clashBoomDelayMs: 250,
    clashBoomMs: 420,
    reserveFlyMs: 650,
    clashCrackMs: 280,
    clashTieMs: 380,
    resolutionHoldMs: 2300,
    /** Oracle reveal: each oracle flips in turn, left to right; an event stays up, then lifts out glowing and burns away. */
    revealFlipMs: 360,
    revealGapMs: 140,
    eventHoldMs: 900,
    /** A resolved event lifts out glowing (eventLiftMs) and starts burning while it lifts (eventBurnDelayMs after the lift starts), burning for eventBurnMs. */
    eventLiftMs: 250,
    eventBurnDelayMs: 150,
    eventBurnMs: 800,
    /** A destroyed card lifts while its equipment and summons rise off it as cards (burnGearRiseMs), one step; the fire starts burnStartMs in. */
    burnGearRiseMs: 320,
    burnStartMs: 300,
    /** Those cards' width, as a share of the character's. */
    burnGearShare: 0.6,
    /** At most this many lift off (the rest burn with the character). */
    burnGearMax: 5,
    /** A destroyed card's fire waits for its picture at most this long. */
    burnReadyWaitMs: 1200,
    /** Power offer: once both have picked, a pause, the opponent's coin flips, then both offers stay a moment. */
    offerPauseMs: 300,
    offerFlipMs: 420,
    offerHoldMs: 1500,
    /** How long the board stays on the reorganized pantheons after the banner. */
    reorganizationHoldMs: 500,
    /** How long an error message stays on screen. */
    toastMs: 2200,
  },
} as const;

export type Config = typeof CONFIG;

/** Distribution moves for a player on a given turn (1-based). */
export function movesForTurn(turn: number, isActive: boolean): number {
  const table = CONFIG.distributionMoves;
  const row = table[Math.min(Math.max(turn, 1), table.length) - 1];
  return isActive ? row.active : row.other;
}
