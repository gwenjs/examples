import { useActor } from "@gwenjs/core/actor";
import { onEnter, onExit, useSystem } from "@gwenjs/core/scene";
import { Box } from "./actors/Box";
import { Hud } from "./actors/Hud";
import { Player } from "./actors/Player";
import { Target } from "./actors/Target";
import { Wall } from "./actors/Wall";
import { CELL } from "./board";
import { LEVELS, parseLevel } from "./levels";
import { createState, resetState } from "./state";
import { MoveSystem } from "./systems/MoveSystem";
import { SolvedSystem } from "./systems/SolvedSystem";

/** The body shared by the level scenes. `index` is 0-based. */
export function useLevel(index: number): void {
  const level = parseLevel(LEVELS[index] ?? []);
  const state = createState(index + 1);
  const walls = useActor(Wall);
  const targets = useActor(Target);
  const boxes = useActor(Box);
  const player = useActor(Player);
  const hud = useActor(Hud);
  useSystem(MoveSystem(state));
  useSystem(SolvedSystem(state));

  onEnter(() => {
    resetState(state);
    // Without a camera the world layer puts world (0, 0) at the top-left of the page: centre the room by hand.
    const ox = Math.round((window.innerWidth - level.cols * CELL) / 2);
    const oy = Math.round((window.innerHeight - level.rows * CELL) / 2);
    // Back to front: the DOM order of the slots is the spawn order.
    for (const cell of level.walls) walls.spawn({ ...cell, ox, oy });
    for (const cell of level.targets) targets.spawn({ ...cell, ox, oy });
    for (const cell of level.boxes) boxes.spawn({ ...cell, ox, oy });
    player.spawn({ ...level.player, ox, oy });
    hud.spawn({ level: state.level });
  });

  onExit(() => {
    for (const actor of [walls, targets, boxes, player, hud]) actor.despawnAll();
  });
}
