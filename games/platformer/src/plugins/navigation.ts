import { useHook } from "@gwenjs/core";
import { definePlugin } from "@gwenjs/kit/plugin";

/** The scene that follows each level, by `defineScene` name. */
const next = { Level1: "Level2", Level2: "Level3", Level3: "Win" } as const;

function isLevel(name: string | null): name is keyof typeof next {
  return name !== null && Object.hasOwn(next, name);
}

// Scenes emit hooks, this plugin enters the next scene by name. The `scenes` service exists once the scenes have
// started: it is read when the hook fires. Two `level:complete` in one frame ask the same move twice: the navigator
// runs it once.
export default definePlugin(() => ({
  name: "platformer:navigation",
  setup(engine) {
    useHook("level:complete", (coins) => {
      const scenes = engine.inject("scenes");
      const from = scenes.current;
      if (isLevel(from)) void scenes.replace(next[from], { coins });
    });
    useHook("game:again", () => {
      void engine.inject("scenes").replace("Level1");
    });
  },
}));
