import { emit } from "@gwenjs/core";
import { defineSystem, onUpdate, useQuery } from "@gwenjs/core/system";
import { Keys, useKeyboard, useMouse, useTouch } from "@gwenjs/input";
import { BoxTag, GridPos, PlayerTag, WallTag } from "../components";
import type { PuzzleState } from "../state";
import { findAt, firstOf } from "./grid";

/** Pixels the pointer must be away from the keeper to count as a direction. */
const DEAD_ZONE = 8;

function inside(element: Element | null, x: number, y: number): boolean {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * The rules. Keyboard, mouse and touch go in; steps, pushes, undo and restart come out.
 * Walls, boxes and the keeper are read and written through `GridPos` queries.
 */
export const MoveSystem = defineSystem((state: PuzzleState) => {
  const keyboard = useKeyboard();
  const mouse = useMouse();
  const touch = useTouch();
  const walls = useQuery([GridPos, WallTag]);
  const boxes = useQuery([GridPos, BoxTag]);
  const players = useQuery([GridPos, PlayerTag]);

  /** One step. Blocked by a wall, or by a box that has a wall or a box behind it. */
  const step = (dc: number, dr: number): void => {
    const player = firstOf(players);
    if (!player) return;
    const col = (player.grid.col[player.index] ?? 0) + dc;
    const row = (player.grid.row[player.index] ?? 0) + dr;
    if (findAt(walls, col, row)) return;
    const box = findAt(boxes, col, row);
    if (box) {
      if (findAt(walls, col + dc, row + dr) || findAt(boxes, col + dc, row + dr)) return;
      box.grid.col[box.index] = col + dc;
      box.grid.row[box.index] = row + dr;
    }
    player.grid.col[player.index] = col;
    player.grid.row[player.index] = row;
    state.moves += 1;
    state.history.push({ dc, dr, pushed: box !== undefined });
    emit("puzzle:moved", state.moves, box !== undefined);
  };

  /** Takes the last step back, with the box it pushed. Returns false when there is nothing to undo. */
  const takeBack = (): boolean => {
    const last = state.history.pop();
    const player = firstOf(players);
    if (!last || !player) return false;
    const col = player.grid.col[player.index] ?? 0;
    const row = player.grid.row[player.index] ?? 0;
    if (last.pushed) {
      const box = findAt(boxes, col + last.dc, row + last.dr);
      if (box) {
        box.grid.col[box.index] = col;
        box.grid.row[box.index] = row;
      }
    }
    player.grid.col[player.index] = col - last.dc;
    player.grid.row[player.index] = row - last.dr;
    state.moves -= 1;
    return true;
  };

  const undo = (): void => {
    if (takeBack()) emit("puzzle:undone", state.moves);
  };

  const restart = (): void => {
    if (state.history.length === 0) return;
    while (takeBack());
    emit("puzzle:restarted");
  };

  /** A click or a tap: a button of the HUD, or one step toward the pointer along its dominant axis. */
  const point = (x: number, y: number): void => {
    if (inside(document.querySelector("[data-undo]"), x, y)) return undo();
    if (inside(document.querySelector("[data-restart]"), x, y)) return restart();
    const keeper = document.querySelector("[data-player]")?.getBoundingClientRect();
    if (!keeper) return;
    const dx = x - (keeper.left + keeper.width / 2);
    const dy = y - (keeper.top + keeper.height / 2);
    if (Math.max(Math.abs(dx), Math.abs(dy)) < DEAD_ZONE) return;
    if (Math.abs(dx) >= Math.abs(dy)) step(Math.sign(dx), 0);
    else step(0, Math.sign(dy));
  };

  /** Ids of the touches already handled. A system never sees the `began` phase, so a tap is a new id. */
  const handled = new Set<number>();

  const readTouch = (): void => {
    const live = new Set<number>();
    for (const touchPoint of touch.points.values()) {
      live.add(touchPoint.id);
      if (handled.has(touchPoint.id)) continue;
      handled.add(touchPoint.id);
      point(touchPoint.position.x, touchPoint.position.y);
    }
    for (const id of handled) if (!live.has(id)) handled.delete(id);
  };

  onUpdate(() => {
    if (state.solved) return;
    if (keyboard.isJustPressed(Keys.ArrowRight)) step(1, 0);
    else if (keyboard.isJustPressed(Keys.ArrowLeft)) step(-1, 0);
    else if (keyboard.isJustPressed(Keys.ArrowDown)) step(0, 1);
    else if (keyboard.isJustPressed(Keys.ArrowUp)) step(0, -1);
    else if (keyboard.isJustPressed(Keys.Z)) undo();
    else if (keyboard.isJustPressed(Keys.R)) restart();
    else if (mouse.isButtonJustPressed(0)) point(mouse.position.screenX, mouse.position.screenY);
    else readTouch();
  });
});
