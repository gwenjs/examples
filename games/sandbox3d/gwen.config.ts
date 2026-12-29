import { defineConfig } from "@gwenjs/app";
import audio from "@gwenjs/audio/module";
import camera3d from "@gwenjs/camera3d/module";
import inspector from "@gwenjs/inspector/module";
import physics3d from "@gwenjs/physics3d/module";
import rendererHtml from "@gwenjs/renderer-html/module";
import rendererThree from "@gwenjs/renderer-three/module";

export default defineConfig({
  globalCss: ["./src/styles/global.css"],
  mainScene: "sandbox",
  // `@gwenjs/inspector` is dev only: `gwen dev` has its panel, `gwen build` and `gwen preview` do not (see README).
  modules: [
    physics3d({ gravity: { y: -9.81 } }),
    rendererThree({ antialias: false, clearColor: 0x11161d }),
    camera3d(),
    rendererHtml({ layers: { hud: { order: 100 } } }),
    audio({ buses: { sfx: { volume: 0.7 } } }),
    inspector(),
  ],
  // Two modules implement `#gwen/visual`, and nothing here imports it: gwenjs/gwen#2127 will make this line optional.
  contracts: { visual: "@gwenjs/renderer-three" },
  // `engine.variant` is not set: it is derived from the modules ("physics3d").
});
