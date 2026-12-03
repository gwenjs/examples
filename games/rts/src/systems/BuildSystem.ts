import { emit } from "@gwenjs/core";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { COST, PLAYER_BASE, state, unitProps } from "../state";

/** Consumes the HUD build queue (pays the cost, spawns beside the base) and the spawn queue of the enemy AI. */
export const BuildSystem = defineSystem(() => {
  let built = 0;
  onUpdate(() => {
    for (const kind of state.buildQueue.splice(0)) {
      if (state.credits < COST[kind]) continue;
      state.credits -= COST[kind];
      built += 1;
      state.spawnUnit(unitProps(kind, 0, PLAYER_BASE.x + 110, PLAYER_BASE.y + 20 + (built % 5) * 30));
      emit("rts:spawned");
    }
    for (const request of state.spawnQueue.splice(0)) {
      state.spawnUnit(unitProps(request.kind, request.side, request.x, request.y, request.to));
    }
  });
});
