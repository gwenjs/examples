import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import rendererHtml from "@gwenjs/renderer-html/module";

export default defineConfig({
  mainScene: "Game",
  modules: [input(), rendererHtml({ layers: { hud: { order: 100, coordinate: "world" } } })],
});
