import { defineSceneRouter } from "@gwenjs/core/scene";
import { Level1Scene } from "./scenes/Level1Scene";

export const AppRouter = defineSceneRouter({
  initial: "level1",
  routes: { level1: { scene: Level1Scene, on: {} } },
});
