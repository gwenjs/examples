import { defineHooks } from "@gwenjs/core";
import type { InferHooks } from "@gwenjs/schema";
import type { Result } from "./state";

// Scenes emit a `nav:*` event, src/plugins/navigation.ts enters the next scene by name.
export const NavHooks = defineHooks({
  "nav:start": (): void => undefined,
  "nav:gameOver": (_score: number, _result: Result): void => undefined,
  "nav:restart": (): void => undefined,
});

// What the player sees and hears. The actors emit, src/systems/FeedbackSystem.ts reacts (sound, camera shake).
export const FxHooks = defineHooks({
  "fx:shoot": (): void => undefined,
  "fx:enemyHit": (): void => undefined,
  "fx:shipHit": (): void => undefined,
  "fx:boss": (): void => undefined,
});

// `gwen build` and `gwen prepare` do not write `.gwen/types/hooks.d.ts` (see README, Frictions): the same declaration by hand.
declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof NavHooks>, InferHooks<typeof FxHooks> {}
}
