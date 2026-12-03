import { defineConfig } from "@playwright/test";

// The game is built by `gwen build` first (see scripts/run-game.mjs), then served as built.
// Port 4174: other games run Playwright at the same time on the same machine.
export default defineConfig({
  testDir: "./tests",
  // The tests wait on game time (waves, hits), which can take a few seconds on a slow machine.
  timeout: 60_000,
  use: { baseURL: "http://localhost:4174", viewport: { width: 800, height: 600 } },
  webServer: {
    command: "pnpm exec gwen preview --port 4174",
    url: "http://localhost:4174",
    reuseExistingServer: false,
  },
});
