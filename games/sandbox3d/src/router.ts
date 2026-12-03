import { defineSceneRouter } from "@gwenjs/core/scene";
import { SandboxScene } from "./scenes/SandboxScene";

export const AppRouter = defineSceneRouter({
  initial: "sandbox",
  routes: { sandbox: { scene: SandboxScene, on: {} } },
});
