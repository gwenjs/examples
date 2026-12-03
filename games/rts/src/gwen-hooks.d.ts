// `gwen build` did not write `.gwen/types/hooks.d.ts` (README Frictions, 3): this is the block it should generate.
import type { InferHooks } from "@gwenjs/schema";
import type { RtsHooks } from "./hooks";

declare module "@gwenjs/schema" {
  interface GwenRuntimeHooks extends InferHooks<typeof RtsHooks> {}
}
