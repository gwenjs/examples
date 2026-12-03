import { GridPos } from "../components";

type Column = { [index: number]: number };

/** The `GridPos` columns of one chunk. */
export interface Grid {
  col: Column;
  row: Column;
}

/** The part of a query chunk that the grid helpers read. */
export interface GridChunk {
  count: number;
  get(def: typeof GridPos): Grid;
}

/** A row of a chunk: where an entity of a query lives. */
export interface Hit {
  grid: Grid;
  index: number;
}

/** The entity of `query` that stands on a cell, if any. Read it right away: a structural change invalidates it. */
export function findAt(query: Iterable<GridChunk>, col: number, row: number): Hit | undefined {
  let hit: Hit | undefined;
  for (const chunk of query) {
    const grid = chunk.get(GridPos);
    for (let index = 0; index < chunk.count; index += 1) {
      if (grid.col[index] === col && grid.row[index] === row) hit = { grid, index };
    }
  }
  return hit;
}

/** The first entity of `query`. */
export function firstOf(query: Iterable<GridChunk>): Hit | undefined {
  let hit: Hit | undefined;
  for (const chunk of query) {
    if (hit === undefined && chunk.count > 0) hit = { grid: chunk.get(GridPos), index: 0 };
  }
  return hit;
}

/** Every cell held by the entities of `query`. */
export function cellsOf(query: Iterable<GridChunk>): { col: number; row: number }[] {
  const cells: { col: number; row: number }[] = [];
  for (const chunk of query) {
    const grid = chunk.get(GridPos);
    for (let index = 0; index < chunk.count; index += 1) {
      cells.push({ col: grid.col[index] ?? 0, row: grid.row[index] ?? 0 });
    }
  }
  return cells;
}
