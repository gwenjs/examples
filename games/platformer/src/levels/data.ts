/** All sizes and positions are in metres (`layouts.ts` turns them into pixels), y points down. The player starts at (0, 0). */

export interface BlockDef {
  /** Centre. */
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "ground" | "step";
}

export interface MoverDef {
  /** Centre at the start of the trip. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The trip: the platform goes from (x, y) to (x + dx, y + dy) and back. */
  dx: number;
  dy: number;
  speed: number;
}

export interface LevelDef {
  level: number;
  blocks: BlockDef[];
  movers: MoverDef[];
  coins: { x: number; y: number }[];
  flag: { x: number; y: number };
}

/** The top of the ground is at y = 0.5: the player (1 m) rests with its centre at y = 0. */
const GROUND_TOP = 0.5;

/** A slab of ground from x0 to x1, one metre thick. */
function slab(x0: number, x1: number, top = GROUND_TOP): BlockDef {
  return { x: (x0 + x1) / 2, y: top + 0.5, w: x1 - x0, h: 1, kind: "ground" };
}

/** A block `height` metres high that stands on the ground. */
function step(x0: number, x1: number, height: number): BlockDef {
  return { x: (x0 + x1) / 2, y: GROUND_TOP - height / 2, w: x1 - x0, h: height, kind: "step" };
}

/** A platform that moves, its top flush with the ground at the start of the trip. */
function mover(x: number, dx: number, dy: number, speed: number, w = 3): MoverDef {
  return { x, y: GROUND_TOP + 0.25, w, h: 0.5, dx, dy, speed };
}

/** Level 1: a long road with a step. */
export const level1: LevelDef = {
  level: 1,
  blocks: [slab(-8, 70), step(6, 14, 1)],
  movers: [],
  coins: [
    { x: 3, y: -1 },
    { x: 10, y: -1.5 },
    { x: 20, y: -1 },
    { x: 28, y: -1 },
  ],
  flag: { x: 36, y: -1.25 },
};

/** Level 2: two gaps, a moving platform bridges the last one. */
export const level2: LevelDef = {
  level: 2,
  blocks: [slab(-8, 10), slab(14, 26), slab(35, 62), step(40, 46, 1)],
  movers: [mover(28, 5, 0, 2)],
  coins: [
    { x: 4, y: -1 },
    { x: 12, y: -2.5 },
    { x: 30.5, y: -1.5 },
    { x: 43, y: -1.5 },
  ],
  flag: { x: 56, y: -1.25 },
};

/** Level 3: a gap, a long bridge and a lift to the high ledge. */
export const level3: LevelDef = {
  level: 3,
  blocks: [slab(-8, 8), slab(12, 22), step(16, 18, 1), slab(33, 41), slab(47, 64, -3)],
  movers: [mover(25, 5, 0, 2), mover(44, 0, -4, 2)],
  coins: [
    { x: 10, y: -2.5 },
    { x: 17, y: -1.5 },
    { x: 30, y: -1.5 },
    { x: 44, y: -4.5 },
  ],
  flag: { x: 58, y: -4.75 },
};
