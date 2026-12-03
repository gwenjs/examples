import { defineSceneRouter } from "@gwenjs/core/scene";
import { TitleScene } from "./scenes/TitleScene";

export const AppRouter = defineSceneRouter({
  initial: "title",
  routes: { title: { scene: TitleScene, on: {} } },
});
