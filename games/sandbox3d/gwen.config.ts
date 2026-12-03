import { defineConfig } from "@gwenjs/app";

export default defineConfig({
  globalCss: ["./src/styles/global.css"],
  mainScene: "sandbox",
  // `@gwenjs/inspector` is dev only: `gwen dev` has its panel, `gwen build` and `gwen preview` do not (see README).
  modules: [
    "@gwenjs/physics3d",
    "@gwenjs/renderer-three",
    "@gwenjs/camera3d",
    "@gwenjs/renderer-html",
    "@gwenjs/audio",
    "@gwenjs/inspector",
  ],
  // `engine.variant` is not set: it is derived from the modules ("physics3d").
  physics3d: { gravity: { y: -9.81 } },
  rendererThree: { antialias: false, clearColor: 0x11161d },
  rendererHtml: { layers: { hud: { order: 100 } } },
  audio: { buses: { sfx: { volume: 0.7 } } },
});
