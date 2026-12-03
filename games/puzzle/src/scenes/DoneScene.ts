import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, onExit } from "@gwenjs/core/scene";
import { Done } from "../actors/Done";

export const DoneScene = defineScene("done", () => {
  const done = useActor(Done);
  onEnter((params) => {
    done.spawnOnce({ moves: Number(params?.moves ?? 0) });
  });
  onExit(() => done.despawnAll());
});
