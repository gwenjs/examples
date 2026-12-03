import { defineConfig } from "@playwright/test";

// The game is built by `gwen build` first (see scripts/run-game.mjs), then served as built.
// A level takes a few seconds of real play, so a test gets 60 s.
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  use: { baseURL: "http://localhost:4175" },
  webServer: {
    command: "pnpm exec gwen preview --port 4175",
    url: "http://localhost:4175",
    reuseExistingServer: false,
  },
});
