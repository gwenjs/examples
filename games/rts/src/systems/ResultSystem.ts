import { emit, type EntityId } from "@gwenjs/core";
import type { ActorHandle } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate, useQuery } from "@gwenjs/core/system";
import { Hp, Kind, Team } from "../components";
import type { BaseProps } from "../actors/Base";
import { Game, type UnitProps } from "../state";

/** Despawns what has no health left. A base that falls ends the game: the enemy one is a win, the player one a loss. */
export const ResultSystem = defineSystem((units: ActorHandle<UnitProps, void>, bases: ActorHandle<BaseProps, void>) => {
  const state = useStore(Game);
  const mortal = useQuery([Hp, Kind, Team]);
  const dead: { id: EntityId; kind: number; side: number }[] = [];
  onUpdate(() => {
    dead.length = 0;
    for (const chunk of mortal) {
      const hp = chunk.get(Hp);
      const kind = chunk.get(Kind);
      const team = chunk.get(Team);
      for (let row = 0; row < chunk.count; row += 1) {
        if (hp.hp[row]! <= 0) dead.push({ id: chunk.entityId(row), kind: kind.kind[row]!, side: team.side[row]! });
      }
    }
    for (const unit of dead) {
      state.selection = state.selection.filter((id) => id !== String(unit.id));
      if (unit.kind === 2) {
        bases.despawn(unit.id);
        if (!state.result) {
          state.result = unit.side === 1 ? "win" : "lose";
          emit(state.result === "win" ? "rts:won" : "rts:lost");
        }
      } else {
        units.despawn(unit.id);
      }
      emit("rts:destroyed");
    }
  });
});
