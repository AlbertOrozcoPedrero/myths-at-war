import type { GameState, PlayerId } from "../engine";

/** Short phase name for the bottom bar. */
export function phaseLabel(state: GameState, me: PlayerId): string {
  if (state.pending)
    return state.pending.player === me
      ? state.pending.prompt
      : "Opponent is choosing…";
  switch (state.phase) {
    case "offer":
      return "POWER offer";
    case "chooseFirst":
      return "Choose who starts";
    case "oracle": {
      const step = state.oracleStep;
      const who = step?.player === me ? "Oracle" : "Opponent oracle";
      return step ? `${who} · ${step.movesLeft} moves` : "Oracle";
    }
    case "influence":
      return "Influence";
    case "assignment":
      return "Assignment";
    case "confrontation":
      return "Confrontation";
    case "gameOver":
      return state.winner === "draw"
        ? "Draw"
        : state.winner === me
          ? "You win"
          : "You lose";
  }
}
