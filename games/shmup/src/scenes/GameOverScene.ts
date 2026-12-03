import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, onExit, useSystem } from "@gwenjs/core/scene";
import { GameOverView } from "../actors/GameOverView";
import { ConfirmSystem } from "../systems/ConfirmSystem";

export const GameOverScene = defineScene("GameOver", () => {
  const view = useActor(GameOverView);
  useSystem(ConfirmSystem("nav:restart", 0.6));
  onEnter(() => {
    view.spawnOnce();
  });
  onExit(() => view.despawnAll());
});
