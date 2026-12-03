import { defineHooks, type InferHooks } from "@gwenjs/core";

/** The events of the game. */
export const PuzzleHooks = defineHooks({
  /** One effective step. `pushed` is true when a box moved with the player. */
  "puzzle:moved": (_moves: number, _pushed: boolean): void => undefined,
  /** One step taken back. */
  "puzzle:undone": (_moves: number): void => undefined,
  /** The level is back at its first position. */
  "puzzle:restarted": (): void => undefined,
  /** Every box is on a target. Emitted once per level. */
  "puzzle:solved": (_level: number, _moves: number): void => undefined,
});

// `gwen build` did not write `.gwen/types/hooks.d.ts` (see Frictions in README.md), so the contract is merged by hand.
declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof PuzzleHooks> {}
}
