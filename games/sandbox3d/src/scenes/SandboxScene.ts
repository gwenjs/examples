import type { EntityId } from "@gwenjs/core";
import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, onExit, useSystem } from "@gwenjs/core/scene";
import { useStore } from "@gwenjs/core/store";
import { Ball } from "../actors/Ball";
import { Block } from "../actors/Block";
import { Fragment } from "../actors/Fragment";
import { Ground } from "../actors/Ground";
import { Hud } from "../actors/Hud";
import { Stage } from "../actors/Stage";
import { Sandbox } from "../state";
import { FeedbackSystem } from "../systems/FeedbackSystem";
import { SandboxSystem } from "../systems/SandboxSystem";
import { wallCells } from "../wall";

/** Balls kept alive at once: the oldest goes when a new one is thrown. */
const MAX_BALLS = 6;

export const SandboxScene = defineScene("sandbox", () => {
  const state = useStore(Sandbox);
  const ground = useActor(Ground);
  const blocks = useActor(Block);
  const balls = useActor(Ball);
  const fragments = useActor(Fragment);
  const stage = useActor(Stage);
  const hud = useActor(Hud);
  const thrown: EntityId[] = [];

  const spawnWall = (): void => {
    for (const cell of wallCells()) blocks.spawn({ row: cell.row }, { at: [cell.x, cell.y, cell.z] });
  };

  useSystem(FeedbackSystem());
  useSystem(
    SandboxSystem({
      spawnWall,
      clear: () => {
        blocks.despawnAll();
        balls.despawnAll();
        fragments.despawnAll();
        thrown.length = 0;
      },
      throwBall: (shot) => {
        thrown.push(balls.spawn({ velocity: shot.velocity }, { at: [shot.origin.x, shot.origin.y, shot.origin.z] }));
        while (thrown.length > MAX_BALLS) {
          const oldest = thrown.shift();
          if (oldest !== undefined) balls.despawn(oldest);
        }
      },
      breakBlock: ({ blockId, row, position, rotation, shards }) => {
        blocks.despawn(blockId);
        for (const { shard, velocity } of shards) fragments.spawn({ shard, row, rotation, velocity }, { at: [position.x, position.y, position.z] });
      },
      setOrbit: (on) => stage.get()?.orbit(on),
    }),
  );

  /** A click on a HUD button asks for that button; a click anywhere else is a throw toward the pointer. */
  const onClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : undefined;
    if (target?.closest("[data-reset]")) state.pendingReset = true;
    else if (target?.closest("[data-orbit]")) state.pendingOrbit = true;
    else if (!target?.closest("[data-sandbox-hud]")) {
      state.pendingThrow = {
        nx: (event.clientX / window.innerWidth) * 2 - 1,
        ny: 1 - (event.clientY / window.innerHeight) * 2,
      };
    }
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "KeyR") state.pendingReset = true;
    else if (event.code === "KeyO") state.pendingOrbit = true;
  };

  onEnter(() => {
    window.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    ground.spawn();
    stage.spawn();
    hud.spawn();
    spawnWall();
  });

  onExit(() => {
    window.removeEventListener("click", onClick);
    window.removeEventListener("keydown", onKey);
  });
});
