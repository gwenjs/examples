import { useHook } from "@gwenjs/core";
import { useSceneRouter } from "@gwenjs/core/scene";
import { AppRouter } from "../router";

// Wired in a local plugin, outside the scene graph: a scene that imported the router would be a circular import.
export default () => ({
  name: "app:navigation",
  setup() {
    const nav = useSceneRouter(AppRouter);
    useHook("nav:start", () => void nav.send("START"));
    useHook("nav:gameOver", () => void nav.send("GAME_OVER"));
    useHook("nav:restart", () => void nav.send("RESTART"));
  },
});
