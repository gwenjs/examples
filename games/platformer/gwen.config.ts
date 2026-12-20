import { defineConfig } from "@gwenjs/app";
import camera2d from "@gwenjs/camera2d/module";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";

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
    // y points down, so gravity is positive. The bodies are in metres: one world unit of physics2d is one metre
    // (its default is 50 world units per metre).
    physics2d({ pixelsPerMeter: 1, gravity: { y: 30 }, layers: { ground: 0, player: 1 } }),
    camera2d(),
  ],
  // Fixed 60 Hz steps: the same simulation on a fast and on a slow machine.
  engine: { physicsHz: 60, maxCatchupSteps: 4 },
});
