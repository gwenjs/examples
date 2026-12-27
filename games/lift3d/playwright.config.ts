import { defineConfig } from "@playwright/test";

// The game is built by `gwen build` first (see scripts/run-game.mjs), then served as built.
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: "http://localhost:4182", viewport: { width: 800, height: 600 } },
  webServer: { command: "pnpm exec gwen preview --port 4182", url: "http://localhost:4182", reuseExistingServer: false },
});
