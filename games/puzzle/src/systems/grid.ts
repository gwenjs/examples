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

/** A `find` or `some` test: the row of a chunk stands on a cell. */
export const standsOn =
  (col: number, row: number) =>
  (chunk: GridChunk, index: number): boolean => {
    const grid = chunk.get(GridPos);
    return grid.col[index] === col && grid.row[index] === row;
  };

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
