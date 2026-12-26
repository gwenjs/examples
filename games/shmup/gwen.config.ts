import { defineConfig } from "@gwenjs/app";
import audio from "@gwenjs/audio/module";
import camera2d from "@gwenjs/camera2d/module";
import physics2d from "@gwenjs/physics2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";

// Physics runs in metres (see PPM in src/constants.ts), without gravity: the game is top-down.
// Who can touch whom is in src/groups.ts.
export default defineConfig({
  mainScene: "Title",
  globalCss: ["./src/styles/global.css"],
  modules: [
    rendererHtml({ layers: { world: { order: 10, coordinate: "world" }, hud: { order: 100 } } }),
    physics2d({ gravity: { x: 0, y: 0 } }),
    camera2d(),
    audio({ buses: { sfx: { volume: 0.6 } } }),
  ],
  // Not the "@gwenjs/input" module: a context cannot go through the JSON config (see README, Frictions).
  // The config holds data only: the plugin is declared by file and export, the entry imports it.
  plugins: [{ src: "/src/input.ts", export: "GameplayInputPlugin" }],
});
