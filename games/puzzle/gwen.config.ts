import { defineConfig } from "@gwenjs/app";

export default defineConfig({
  globalCss: ["./src/styles/global.css"],
  mainScene: "level1",
  modules: ["@gwenjs/input", "@gwenjs/renderer-html"],
  // No physics: the smallest WASM core.
  engine: { variant: "light" },
  rendererHtml: {
    layers: {
      board: { order: 10, coordinate: "world" },
      hud: { order: 100 },
    },
  },
});
