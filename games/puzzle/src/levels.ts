/** Legend: `#` wall, `.` floor, `P` player, `B` box, `T` target. A space is outside the room. */
export const LEVELS: readonly (readonly string[])[] = [
  // Level 1: two moves.
  ["#######", "#PB.T.#", "#.....#", "#######"],
  // Level 2: two boxes in the open.
  ["########", "#T....T#", "#..BB..#", "#..P...#", "#......#", "########"],
  // Level 3: three boxes around a pillar.
  ["########", "#T...#T#", "#.B..B.#", "#..#...#", "#.B.P..#", "#...T..#", "########"],
];

export interface Cell {
  col: number;
  row: number;
}

export interface ParsedLevel {
  cols: number;
  rows: number;
  walls: Cell[];
  targets: Cell[];
  boxes: Cell[];
  player: Cell;
}

/** Turns the ASCII rows of a level into cells. Throws on a level with no player. */
export function parseLevel(rows: readonly string[]): ParsedLevel {
  const level: ParsedLevel = {
    cols: Math.max(...rows.map((line) => line.length)),
    rows: rows.length,
    walls: [],
    targets: [],
    boxes: [],
    player: { col: -1, row: -1 },
  };
  rows.forEach((line, row) => {
    [...line].forEach((char, col) => {
      if (char === "#") level.walls.push({ col, row });
      else if (char === "T") level.targets.push({ col, row });
      else if (char === "B") level.boxes.push({ col, row });
      else if (char === "P") level.player = { col, row };
    });
  });
  if (level.player.col < 0) throw new Error("a level needs a player (P)");
  return level;
}
