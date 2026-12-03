import { useHook } from "@gwenjs/core";
import { useSceneRouter } from "@gwenjs/core/scene";
import { definePlugin } from "@gwenjs/kit/plugin";
import { AppRouter } from "../router";

/**
 * A solved level goes to the next scene. It lives in a plugin, not in a scene: a scene that imports
 * the router would make a circular import.
 */
export default definePlugin(() => ({
  name: "puzzle:navigation",
  setup() {
    const nav = useSceneRouter(AppRouter);
    useHook("puzzle:solved", (_level, moves) => {
      void nav.send("NEXT", { moves });
    });
  },
}));
