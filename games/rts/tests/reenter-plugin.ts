import { definePlugin } from "@gwenjs/kit/plugin";

/** Test only: the `rts:reenter` DOM event leaves the game scene and enters it again. The game itself has no such move. */
export default definePlugin(() => ({
  name: "rts:reenter",
  setup(engine) {
    window.addEventListener("rts:reenter", () => {
      void engine.inject("scenes").replace("Game");
    });
  },
}));
