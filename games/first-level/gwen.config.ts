import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";
import { GRAVITY } from "./src/units";

export default defineConfig({
  mainScene: "Level",
  globalCss: ["./src/styles/global.css"],
  modules: [
    input(),
    // No camera: (0, 0) is the centre of the screen. "world" follows the actors, "hud" stays on the screen.
    rendererHtml({ layers: { world: { order: 10, coordinate: "world" }, hud: { order: 100 } } }),
    physics2d({ gravity: { y: GRAVITY } }), // y points down: gravity is positive
  ],
  engine: { physicsHz: 60, maxCatchupSteps: 4 }, // fixed steps: the same game on any machine
});
