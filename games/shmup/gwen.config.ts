import { defineConfig } from "@gwenjs/app";

export default defineConfig({
  mainScene: "Title",
  modules: ["@gwenjs/input", "@gwenjs/renderer-html"],
  rendererHtml: { layers: { hud: { order: 100, coordinate: "world" } } },
});
