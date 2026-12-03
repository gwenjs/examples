import { defineSceneRouter } from "@gwenjs/core/scene";
import { GameOverScene } from "./scenes/GameOverScene";
import { GameScene } from "./scenes/GameScene";
import { TitleScene } from "./scenes/TitleScene";

export const AppRouter = defineSceneRouter({
  initial: "title",
  routes: {
    title: { scene: TitleScene, on: { START: "game" } },
    game: { scene: GameScene, on: { GAME_OVER: "gameOver" } },
    gameOver: { scene: GameOverScene, on: { RESTART: "game" } },
  },
});
