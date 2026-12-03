import { defineConfig } from "@playwright/test";

// The game is built by `gwen build` first (see scripts/run-game.mjs), then served as built.
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: "http://localhost:4176" },
  webServer: {
    command: "pnpm exec gwen preview --port 4176",
    url: "http://localhost:4176",
    reuseExistingServer: false,
  },
});
