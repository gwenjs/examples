import { definePrefab } from "@gwenjs/core/actor";
import { GridPos } from "./components";

/** Side of one grid cell, in pixels. Every element of the board is exactly one cell wide. */
export const CELL = 40;

/** Where an actor of the board spawns: its cell, and the pixel origin that centres the room. */
export interface Placement {
  col: number;
  row: number;
  /** World x of column 0. */
  ox: number;
  /** World y of row 0. */
  oy: number;
}

/** The base of every actor of the board: its cell in `GridPos`, and the pixel position of that cell as its start pose. */
export const OnCell = definePrefab([{ def: GridPos, defaults: { col: 0, row: 0 } }], {
  init: (p: Placement, set) => {
    set(GridPos, { col: p.col, row: p.row });
    set.at(p.ox + p.col * CELL, p.oy + p.row * CELL);
  },
});
