import { defineConfig } from "@gwenjs/app";

export default defineConfig({
  globalCss: ["./src/styles/global.css"],
  mainScene: "sandbox",
  modules: ["@gwenjs/physics3d", "@gwenjs/renderer-three", "@gwenjs/camera3d", "@gwenjs/renderer-html"],
  // `engine.variant` is not set: it is derived from the modules ("physics3d").
  physics3d: { gravity: { y: -9.81 } },
  rendererThree: { antialias: false, clearColor: 0x11161d },
  rendererHtml: { layers: { hud: { order: 100 } } },
});
