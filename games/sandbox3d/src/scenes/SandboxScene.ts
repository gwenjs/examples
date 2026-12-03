import type { EntityId } from "@gwenjs/core";
import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, onExit, useSystem } from "@gwenjs/core/scene";
import { Ball } from "../actors/Ball";
import { Block } from "../actors/Block";
import { Fragment } from "../actors/Fragment";
import { Ground } from "../actors/Ground";
import { Hud } from "../actors/Hud";
import { Stage } from "../actors/Stage";
import { createState } from "../state";
import { FeedbackSystem } from "../systems/FeedbackSystem";
import { SandboxSystem } from "../systems/SandboxSystem";
import { wallCells } from "../wall";

/** Balls kept alive at once: the oldest goes when a new one is thrown. */
const MAX_BALLS = 6;

export const SandboxScene = defineScene("sandbox", () => {
  const state = createState();
  const ground = useActor(Ground);
  const blocks = useActor(Block);
  const balls = useActor(Ball);
  const fragments = useActor(Fragment);
  const stage = useActor(Stage);
  const hud = useActor(Hud);
  const thrown: EntityId[] = [];

  const spawnWall = (): void => {
    for (const cell of wallCells()) blocks.spawn({ ...cell, state });
  };

  useSystem(FeedbackSystem());
  useSystem(
    SandboxSystem(state, {
      spawnWall,
      clear: () => {
        blocks.despawnAll();
        balls.despawnAll();
        fragments.despawnAll();
        thrown.length = 0;
      },
      throwBall: (shot) => {
        thrown.push(balls.spawn({ ...shot, state }));
        while (thrown.length > MAX_BALLS) {
          const oldest = thrown.shift();
          if (oldest !== undefined) balls.despawn(oldest);
        }
      },
      breakBlock: ({ blockId, row, position, rotation, shards }) => {
        blocks.despawn(blockId);
        for (const { shard, velocity } of shards) fragments.spawn({ state, shard, row, position, rotation, velocity });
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
    hud.spawn({ state });
    spawnWall();
  });

  onExit(() => {
    window.removeEventListener("click", onClick);
    window.removeEventListener("keydown", onKey);
    for (const actor of [ground, blocks, balls, fragments, stage, hud]) actor.despawnAll();
  });
});
