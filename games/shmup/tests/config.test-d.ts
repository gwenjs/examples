// Type test, checked by `tsc --noEmit` (not a Playwright test: the name does not end in `.test.ts`).
// Module options reach gwen.config.ts as the argument of the imported module value, typed by the module.
import { defineConfig } from "@gwenjs/app";
import audio from "@gwenjs/audio/module";

export const valid = defineConfig({ modules: [audio({ buses: { sfx: { volume: 0.6 } } })] });

// @ts-expect-error -- `bus` is not an audio option.
export const wrongKey = defineConfig({ modules: [audio({ bus: { sfx: { volume: 0.6 } } })] });

// @ts-expect-error -- `volume` is a number.
export const wrongType = defineConfig({ modules: [audio({ buses: { sfx: { volume: "loud" } } })] });

// @ts-expect-error -- no top-level `audio` section: the game does not augment the config interface.
export const section = defineConfig({ audio: { buses: { sfx: { volume: 0.6 } } } });
