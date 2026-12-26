import { defineConfig } from "@gwenjs/app";
import camera2d from "@gwenjs/camera2d/module";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";
import { GRAVITY } from "./src/units";

export default defineConfig({
  mainScene: "Level1",
  globalCss: ["./src/styles/global.css"],
  modules: [
    input(),
    rendererHtml({
      layers: {
        world: { order: 10, coordinate: "world" },
        hud: { order: 100 },
      },
    }),
    // y points down, so gravity is positive.
    physics2d({ gravity: { y: GRAVITY } }),
    camera2d(),
  ],
  // Fixed 60 Hz steps: the same simulation on a fast and on a slow machine.
  engine: { physicsHz: 60, maxCatchupSteps: 4 },
});
