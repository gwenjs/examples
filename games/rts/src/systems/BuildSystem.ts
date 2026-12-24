import { emit } from "@gwenjs/core";
import type { ActorHandle } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { COST, Game, PLAYER_BASE, unitProps, type UnitProps } from "../state";

/** Consumes the HUD build queue (pays the cost, spawns beside the base) and the spawn queue of the enemy AI. */
export const BuildSystem = defineSystem((units: ActorHandle<UnitProps, void>) => {
  const state = useStore(Game);
  let built = 0;
  onUpdate(() => {
    for (const kind of state.buildQueue.splice(0)) {
      if (state.credits < COST[kind]) continue;
      state.credits -= COST[kind];
      built += 1;
      units.spawn(unitProps(kind, 0, PLAYER_BASE.x + 110, PLAYER_BASE.y + 20 + (built % 5) * 30));
      emit("rts:spawned");
    }
    for (const request of state.spawnQueue.splice(0)) {
      units.spawn(unitProps(request.kind, request.side, request.x, request.y, request.to));
    }
  });
});
