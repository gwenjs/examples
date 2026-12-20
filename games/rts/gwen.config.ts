import { defineConfig } from "@gwenjs/app";
import audio from "@gwenjs/audio/module";
import camera2d from "@gwenjs/camera2d/module";
import input from "@gwenjs/input/module";
import rendererHtml from "@gwenjs/renderer-html/module";

export default defineConfig({
  mainScene: "Game",
  modules: [
    input(),
    rendererHtml({
      layers: {
        ground: { order: 0, coordinate: "world" },
        units: { order: 10, coordinate: "world" },
        hud: { order: 100 },
      },
    }),
    camera2d(),
    audio({ buses: { sfx: { volume: 0.6 } } }),
  ],
});
