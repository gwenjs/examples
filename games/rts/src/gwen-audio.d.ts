// `@gwenjs/audio` declares its `audio` config key in dist/augment.d.ts, but no entry point loads that file,
// so `gwen.config.ts` does not typecheck (README Frictions, 1). Same declaration, copied here.
import type { AudioOptions } from "@gwenjs/audio";

declare module "@gwenjs/schema" {
  interface GwenModuleOptions {
    audio?: Omit<AudioOptions, "context">;
  }
}
