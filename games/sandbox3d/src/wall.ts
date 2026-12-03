/** The wall: `COLS` x `ROWS` unit blocks, one deep, centred on x = 0, standing on the ground (y = 0). */
export const COLS = 5;
export const ROWS = 4;
export const BLOCK = 1;
/** A hair of air between blocks, so that the stack does not start in contact. */
const GAP = 0.02;

export interface Cell {
  x: number;
  y: number;
  z: number;
  /** Row, 0 = bottom: gives the colour. */
  row: number;
}

export function wallCells(): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      cells.push({
        x: (col - (COLS - 1) / 2) * (BLOCK + GAP),
        y: BLOCK / 2 + row * (BLOCK + GAP),
        z: 0,
        row,
      });
    }
  }
  return cells;
}
