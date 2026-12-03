import { defineConfig } from "@gwenjs/app";
import { InputPlugin } from "@gwenjs/input";
import { GameplayContext } from "./src/input";

// Physics runs in metres (see PPM in src/constants.ts), without gravity: the game is top-down.
// The layers decide who can touch whom: a bullet only meets enemies, the ship meets enemies and enemy bullets.
export default defineConfig({
  mainScene: "Title",
  globalCss: ["./src/styles/global.css"],
  modules: ["@gwenjs/renderer-html", "@gwenjs/physics2d", "@gwenjs/camera2d", "@gwenjs/audio"],
  // Not the "@gwenjs/input" module: a context cannot go through the JSON config (see README, Frictions).
  plugins: [InputPlugin({ contexts: [GameplayContext], defaultActiveContexts: ["gameplay"] })],
  physics2d: { gravity: { x: 0, y: 0 }, layers: { ship: 0, enemy: 1, bullet: 2, enemyBullet: 3 } },
  audio: { buses: { sfx: { volume: 0.6 } } },
  rendererHtml: { layers: { world: { order: 10, coordinate: "world" }, hud: { order: 100 } } },
});
