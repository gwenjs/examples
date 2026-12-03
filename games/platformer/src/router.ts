import { defineSceneRouter } from "@gwenjs/core/scene";
import { Level1 } from "./scenes/Level1";
import { Level2 } from "./scenes/Level2";
import { Level3 } from "./scenes/Level3";
import { Win } from "./scenes/Win";

export const AppRouter = defineSceneRouter({
  initial: "level1",
  routes: {
    level1: { scene: Level1, on: { NEXT: "level2" } },
    level2: { scene: Level2, on: { NEXT: "level3" } },
    level3: { scene: Level3, on: { NEXT: "win" } },
    win: { scene: Win, on: { AGAIN: "level1" } },
  },
});
