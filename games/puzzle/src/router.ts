import { defineSceneRouter } from "@gwenjs/core/scene";
import { DoneScene } from "./scenes/DoneScene";
import { Level1Scene } from "./scenes/Level1Scene";
import { Level2Scene } from "./scenes/Level2Scene";
import { Level3Scene } from "./scenes/Level3Scene";

/** Solving a level sends NEXT (see plugins/navigation.ts). */
export const AppRouter = defineSceneRouter({
  initial: "level1",
  routes: {
    level1: { scene: Level1Scene, on: { NEXT: "level2" } },
    level2: { scene: Level2Scene, on: { NEXT: "level3" } },
    level3: { scene: Level3Scene, on: { NEXT: "done" } },
    done: { scene: DoneScene, on: {} },
  },
});
