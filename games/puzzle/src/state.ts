/** One effective step, kept so that undo can take it back. */
export interface Step {
  dc: number;
  dr: number;
  /** A box moved with the player. */
  pushed: boolean;
}

/** What a level remembers while it runs. One per scene, handed to its systems. */
export interface PuzzleState {
  /** 1-based level number, shown by the HUD. */
  level: number;
  moves: number;
  history: Step[];
  /** Set when the level is solved: the input stops while the next scene loads. */
  solved: boolean;
}

export function createState(level: number): PuzzleState {
  return { level, moves: 0, history: [], solved: false };
}

export function resetState(state: PuzzleState): void {
  state.moves = 0;
  state.history.length = 0;
  state.solved = false;
}
