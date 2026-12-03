import { defineHooks } from "@gwenjs/core";

/** Events the systems emit and the sound system listens to. */
export const RtsHooks = defineHooks({
  "rts:deposit": (): void => undefined,
  "rts:hit": (): void => undefined,
  "rts:spawned": (): void => undefined,
  "rts:destroyed": (): void => undefined,
  "rts:won": (): void => undefined,
  "rts:lost": (): void => undefined,
});
