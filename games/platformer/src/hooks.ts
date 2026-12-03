import { defineHooks } from "@gwenjs/core";
import type { InferHooks } from "@gwenjs/schema";

/** Events between actors, scenes and the navigation plugin. */
export const GameHooks = defineHooks({
  "level:complete": (_coins: number): void => undefined,
  "level:fell": (): void => undefined,
  "coin:collect": (): void => undefined,
  "game:again": (): void => undefined,
});

// `gwen build` does not write `.gwen/types/hooks.d.ts` (see README, Frictions): declare the types here.
declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof GameHooks> {}
}
