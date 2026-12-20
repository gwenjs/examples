import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import rendererHtml from "@gwenjs/renderer-html/module";

export default defineConfig({
  globalCss: ["./src/styles/global.css"],
  mainScene: "level1",
  modules: [
    input(),
    rendererHtml({
      layers: {
        board: { order: 10, coordinate: "world" },
        hud: { order: 100 },
      },
    }),
  ],
  // No physics: the smallest WASM core.
  engine: { variant: "light" },
});
