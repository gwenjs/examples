import { emit } from "@gwenjs/core";
import { useActorLookup } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate, useQuery } from "@gwenjs/core/system";
import { Keys, useKeyboard, useMouse, useTouch } from "@gwenjs/input";
import { Box } from "../actors/Box";
import { Player } from "../actors/Player";
import { BoxTag, GridPos, PlayerTag, WallTag } from "../components";
import { Level } from "../state";
import { standsOn } from "./grid";

/** Pixels the pointer must be away from the keeper to count as a direction. */
const DEAD_ZONE = 8;

function inside(element: Element | null, x: number, y: number): boolean {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * The rules. Keyboard, mouse and touch go in; steps, pushes, undo and restart come out.
 * Walls are found with a query. A box and the keeper are found with a query, then read and written through the
 * `GridPos` handle that their actor returns.
 */
export const MoveSystem = defineSystem(() => {
  const state = useStore(Level);
  const keyboard = useKeyboard();
  const mouse = useMouse();
  const touch = useTouch();
  const walls = useQuery([GridPos, WallTag]);
  const boxes = useQuery([GridPos, BoxTag]);
  const players = useQuery([GridPos, PlayerTag]);
  const boxActors = useActorLookup(Box);
  const playerActors = useActorLookup(Player);

  /** The `GridPos` of the keeper. */
  const keeper = () => {
    const id = players.first();
    return id === undefined ? undefined : playerActors.get(id)?.pos;
  };

  /** The `GridPos` of the box that stands on a cell, if any. */
  const boxAt = (col: number, row: number) => {
    const id = boxes.find(standsOn(col, row));
    return id === undefined ? undefined : boxActors.get(id)?.pos;
  };

  /** One step. Blocked by a wall, or by a box that has a wall or a box behind it. */
  const step = (dc: number, dr: number): void => {
    const player = keeper();
    if (!player) return;
    const col = player.col + dc;
    const row = player.row + dr;
    if (walls.some(standsOn(col, row))) return;
    const box = boxAt(col, row);
    if (box) {
      if (walls.some(standsOn(col + dc, row + dr)) || boxAt(col + dc, row + dr)) return;
      box.$set({ col: col + dc, row: row + dr });
    }
    player.$set({ col, row });
    state.moves += 1;
    state.history.push({ dc, dr, pushed: box !== undefined });
    emit("puzzle:moved", state.moves, box !== undefined);
  };

  /** Takes the last step back, with the box it pushed. Returns false when there is nothing to undo. */
  const takeBack = (): boolean => {
    const last = state.history.pop();
    const player = keeper();
    if (!last || !player) return false;
    const { col, row } = player;
    if (last.pushed) boxAt(col + last.dc, row + last.dr)?.$set({ col, row });
    player.$set({ col: col - last.dc, row: row - last.dr });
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
