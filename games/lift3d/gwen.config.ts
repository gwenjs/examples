import { defineConfig } from "@gwenjs/app";
import camera3d from "@gwenjs/camera3d/module";
import input from "@gwenjs/input/module";
import physics3d from "@gwenjs/physics3d/module";
import rendererThree from "@gwenjs/renderer-three/module";

export default defineConfig({
  mainScene: "Yard",
  globalCss: ["./src/styles/global.css"],
  modules: [input(), physics3d(), rendererThree({ clearColor: 0x11161d }), camera3d()],
  engine: { physicsHz: 60, maxCatchupSteps: 4 }, // fixed steps: the same game on any machine
});
