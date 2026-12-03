import { useHook } from "@gwenjs/core";
import { useSound } from "@gwenjs/audio";
import { defineSystem } from "@gwenjs/core/system";
import { createSfx } from "../sfx";

/** What the player hears: the generated sound effects, played on the game events. */
export const FeedbackSystem = defineSystem("FeedbackSystem", () => {
  const sfx = createSfx();
  const throwing = useSound(sfx.throw, { bus: "sfx" });
  const crack = useSound(sfx.crack, { bus: "sfx" });
  const reset = useSound(sfx.reset, { bus: "sfx" });

  useHook("sandbox:thrown", () => throwing.play());
  useHook("sandbox:broke", () => crack.play());
  useHook("sandbox:reset", () => reset.play());
});
