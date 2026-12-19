import { useHook } from "@gwenjs/core";
import { definePlugin } from "@gwenjs/kit/plugin";

/** The scene that follows each level, by `defineScene` name. */
const next = { level1: "level2", level2: "level3", level3: "done" } as const;

function isLevel(name: string | null): name is keyof typeof next {
  return name !== null && Object.hasOwn(next, name);
}

/**
 * A solved level enters the next scene, with the moves it took. The `scenes` service exists once the scenes have
 * started: it is read when the hook fires.
 */
export default definePlugin(() => ({
  name: "puzzle:navigation",
  setup(engine) {
    useHook("puzzle:solved", (_level, moves) => {
      const scenes = engine.inject("scenes");
      const from = scenes.current;
      if (isLevel(from)) void scenes.replace(next[from], { moves });
    });
  },
}));
