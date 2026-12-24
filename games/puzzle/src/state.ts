import { defineStore } from "@gwenjs/core/store";

/** One effective step, kept so that undo can take it back. */
export interface Step {
  dc: number;
  dr: number;
  /** A box moved with the player. */
  pushed: boolean;
}

/** What a level remembers while it runs. One per scene, read by `useStore(Level)`. */
export interface PuzzleState {
  /** 1-based level number, shown by the HUD. */
  level: number;
  moves: number;
  history: Step[];
  /** Set when the level is solved: the input stops while the next scene loads. */
  solved: boolean;
}

/** The state of the running level. A new entry of the scene starts again from these values. */
export const Level = defineStore(
  "puzzle:level",
  (): PuzzleState => ({ level: 1, moves: 0, history: [], solved: false }),
  { scope: "scene" },
);
