import { defineConfig } from "@playwright/test";

// The game is built by `gwen build` first (see scripts/run-game.mjs), then served as built.
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: "http://localhost:4181" },
  webServer: { command: "pnpm exec gwen preview --port 4181", url: "http://localhost:4181", reuseExistingServer: false },
});
