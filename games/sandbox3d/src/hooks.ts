import { defineHooks, type InferHooks } from "@gwenjs/core";

/** The events of the game. */
export const SandboxHooks = defineHooks({
  /** A ball left the camera. */
  "sandbox:thrown": (): void => undefined,
  /** A block broke into `fragments` pieces. */
  "sandbox:broke": (_blockId: bigint, _fragments: number): void => undefined,
  /** The orbit camera started or stopped. */
  "sandbox:orbit": (_on: boolean): void => undefined,
  /** The wall is back, the fragments are gone. */
  "sandbox:reset": (): void => undefined,
});

// Same manual merge as games/puzzle/src/hooks.ts: see Frictions in README.md.
declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof SandboxHooks> {}
}
