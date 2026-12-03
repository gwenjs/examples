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
