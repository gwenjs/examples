import { useHook } from "@gwenjs/core";
import { definePlugin } from "@gwenjs/kit/plugin";

// Scenes emit a `nav:*` event, this plugin enters the scene by name. The `scenes` service exists once the scenes
// have started: it is read when the event fires, not at setup.
export default definePlugin(() => ({
  name: "app:navigation",
  setup(engine) {
    useHook("nav:start", () => void engine.inject("scenes").replace("Game"));
    useHook("nav:gameOver", (score, result) => void engine.inject("scenes").replace("GameOver", { score, result }));
    useHook("nav:restart", () => void engine.inject("scenes").replace("Game"));
  },
}));
