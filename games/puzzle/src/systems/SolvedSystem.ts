import { emit } from "@gwenjs/core";
import { defineSystem, onAfterUpdate, useQuery } from "@gwenjs/core/system";
import { BoxTag, GridPos, TargetTag } from "../components";
import type { PuzzleState } from "../state";
import { cellsOf, findAt } from "./grid";

/** Emits `puzzle:solved` once, when every box stands on a target. Runs after the move system. */
export const SolvedSystem = defineSystem((state: PuzzleState) => {
  const boxes = useQuery([GridPos, BoxTag]);
  const targets = useQuery([GridPos, TargetTag]);

  onAfterUpdate(() => {
    // A level never starts solved: no move yet means the actors have not settled on their cells.
    if (state.solved || state.moves === 0) return;
    const cells = cellsOf(boxes);
    if (cells.length === 0 || !cells.every((cell) => findAt(targets, cell.col, cell.row))) return;
    state.solved = true;
    emit("puzzle:solved", state.level, state.moves);
  });
});
