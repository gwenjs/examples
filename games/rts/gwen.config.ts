import { defineConfig } from "@gwenjs/app";

export default defineConfig({
  mainScene: "Game",
  modules: ["@gwenjs/input", "@gwenjs/renderer-html", "@gwenjs/camera2d", "@gwenjs/audio"],
  rendererHtml: {
    layers: {
      ground: { order: 0, coordinate: "world" },
      units: { order: 10, coordinate: "world" },
      hud: { order: 100 },
    },
  },
  audio: { buses: { sfx: { volume: 0.6 } } },
});
