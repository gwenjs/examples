import { defineConfig } from "@gwenjs/app";

export default defineConfig({
  mainScene: "Level1",
  globalCss: ["./src/styles/global.css"],
  modules: ["@gwenjs/input", "@gwenjs/renderer-html", "@gwenjs/physics2d", "@gwenjs/camera2d"],
  // Fixed 60 Hz steps: the same simulation on a fast and on a slow machine.
  engine: { physicsHz: 60, maxCatchupSteps: 4 },
  // y points down, so gravity is positive. The bodies are in metres: one world unit of physics2d is one metre
  // (its default is 50 world units per metre).
  physics2d: { pixelsPerMeter: 1, gravity: { y: 30 }, layers: { ground: 0, player: 1 } },
  rendererHtml: {
    layers: {
      world: { order: 10, coordinate: "world" },
      hud: { order: 100 },
    },
  },
});
