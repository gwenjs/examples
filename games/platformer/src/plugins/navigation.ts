import { useHook } from "@gwenjs/core";
import { useSceneRouter } from "@gwenjs/core/scene";
import { definePlugin } from "@gwenjs/kit/plugin";
import { AppRouter } from "../router";

// Scenes must not import the router (a cycle): they emit hooks, this plugin moves the router.
export default definePlugin(() => ({
  name: "platformer:navigation",
  setup() {
    const nav = useSceneRouter(AppRouter);
    useHook("level:complete", (coins) => {
      void nav.send("NEXT", { coins });
    });
    useHook("game:again", () => {
      void nav.send("AGAIN");
    });
  },
}));
