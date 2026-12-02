import { CONFIG } from "../config";
import { DEFAULT_DECKS } from "../data/decks";
import { useGame } from "./gameStore";

describe("game store", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useGame
      .getState()
      .startGame(
        {
          opponent: "bot",
          myDeck: DEFAULT_DECKS[0],
          opponentDeck: DEFAULT_DECKS[1],
        },
        11,
      );
  });
  afterEach(() => jest.useRealTimers());

  const s = () => useGame.getState();

  it("the bot makes its secret offer by itself, after a pause", () => {
    expect(s().game.offers).toEqual([null, null]);
    jest.advanceTimersByTime(CONFIG.ui.botDelayMs);
    expect(s().game.offers[1]).not.toBeNull();
    expect(s().game.offers[0]).toBeNull();
  });

  it("applies legal moves and reports illegal ones without changing the game", () => {
    expect(s().dispatch({ type: "offer", player: 0, amount: 4 })).toBe(true);
    expect(s().game.offers[0]).toBe(4);
    const before = s().game;
    expect(s().dispatch({ type: "pass", player: 0 })).toBe(false);
    expect(s().game).toBe(before);
    expect(s().error).toBe("Not your turn to act");
    jest.advanceTimersByTime(CONFIG.ui.toastMs);
    expect(s().error).toBeNull();
  });

  it("jumps to the phase scene when the phase changes, but keeps a manual view within a phase", () => {
    s().dispatch({ type: "offer", player: 0, amount: 4 });
    jest.advanceTimersByTime(CONFIG.ui.botDelayMs); // bot offers
    if (s().game.phase === "chooseFirst")
      s().dispatch({ type: "chooseFirst", player: 0, goFirst: true });
    expect(s().game.phase).toBe("oracle");
    expect(s().view).toBe("oracles");
    s().setView("battle");
    const step = s().game.oracleStep!;
    if (step.player === 0) {
      const i = s().game.players[0].oracles.findIndex((o) => o.revealed);
      if (i >= 0) s().dispatch({ type: "distribute", player: 0, oracle: i });
      expect(s().view).toBe("battle");
    }
  });

  it("a full game against the bot can be played to the end through the store", () => {
    // We play with the bot's own policy for player 0 too, via legal moves only.
    const { chooseBotAction } = jest.requireActual("../engine/bot");
    const { actingPlayers } = jest.requireActual("../engine");
    let rng = 3;
    for (let i = 0; i < 5000 && s().game.phase !== "gameOver"; i++) {
      if (actingPlayers(s().game).includes(0)) {
        const c = chooseBotAction(s().game, 0, rng);
        rng = c.rng;
        expect(s().dispatch(c.action)).toBe(true);
      } else {
        jest.advanceTimersByTime(CONFIG.ui.botDelayMs);
      }
    }
    expect(s().game.phase).toBe("gameOver");
  });
});
