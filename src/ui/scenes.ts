import type { Phase } from "../engine";

export type SceneId = "oracles" | "pantheon" | "battle";

export const SCENES: { id: SceneId; label: string }[] = [
  { id: "oracles", label: "Oracles" },
  { id: "pantheon", label: "Pantheons" },
  { id: "battle", label: "Battlefield" },
];

/** The scene the board shows by default during a phase. */
export function homeScene(phase: Phase): SceneId {
  switch (phase) {
    case "oracle":
      return "oracles";
    case "confrontation":
    case "gameOver":
      return "battle";
    default:
      return "pantheon";
  }
}
