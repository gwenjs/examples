import { defineConfig } from "@gwenjs/app";

export default defineConfig({
  mainScene: "Level1",
  globalCss: ["./src/styles/global.css"],
  modules: ["@gwenjs/input", "@gwenjs/renderer-html", "@gwenjs/physics2d", "@gwenjs/camera2d"],
  // Fixed 60 Hz steps: the same simulation on a fast and on a slow machine.
  engine: { physicsHz: 60, maxCatchupSteps: 4 },
  // y points down, so gravity is positive.
  physics2d: { gravity: { y: 30 }, layers: { ground: 0, player: 1 } },
  rendererHtml: {
    layers: {
      world: { order: 10, coordinate: "world" },
      hud: { order: 100 },
    },
  },
});
