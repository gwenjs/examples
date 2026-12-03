import { emit } from "@gwenjs/core";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { aim, type Throw } from "../aim";
import { VIEW, type SandboxState } from "../state";

/** What the scene lets the system do: the actor handles stay in the scene. */
export interface World {
  spawnWall(): void;
  clear(): void;
  throwBall(shot: Throw): void;
  setOrbit(on: boolean): void;
}

/** Runs the requests the DOM handlers left in the state: reset, orbit, throw. One frame later, inside the engine. */
export const SandboxSystem = defineSystem((state: SandboxState, world: World) => {
  onUpdate((dt) => {
    if (state.pendingReset) {
      state.pendingReset = false;
      world.clear();
      world.spawnWall();
      state.fragments = 0;
      emit("sandbox:reset");
    }
    if (state.pendingOrbit) {
      state.pendingOrbit = false;
      state.orbiting = !state.orbiting;
      // `orbit()` restarts its angle at 0, so does the mirror.
      state.angle = 0;
      world.setOrbit(state.orbiting);
      emit("sandbox:orbit", state.orbiting);
    }
    if (state.orbiting) state.angle += VIEW.speed * dt;
    if (state.pendingThrow) {
      const { nx, ny } = state.pendingThrow;
      state.pendingThrow = undefined;
      world.throwBall(aim(nx, ny, window.innerWidth / window.innerHeight, state.angle));
      emit("sandbox:thrown");
    }
  });
});
