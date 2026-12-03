import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, onExit, useSystem } from "@gwenjs/core/scene";
import { TitleView } from "../actors/TitleView";
import { ConfirmSystem } from "../systems/ConfirmSystem";

export const TitleScene = defineScene("Title", () => {
  const view = useActor(TitleView);
  useSystem(ConfirmSystem("nav:start", 0));
  onEnter(() => {
    view.spawnOnce();
  });
  onExit(() => view.despawnAll());
});
