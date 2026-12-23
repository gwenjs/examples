import { defineConfig } from "@playwright/test";

// The game is built by `gwen build` first (see scripts/run-game.mjs), then served as built.
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: "http://localhost:4177" },
  webServer: [
    {
      command: "pnpm exec gwen preview --port 4177",
      url: "http://localhost:4177",
      reuseExistingServer: false,
    },
    // The game plus a test plugin that leaves the scene and enters it again (tests/reenter.spec.ts).
    {
      command: "node tests/reenter-server.mjs 4179",
      url: "http://localhost:4179",
      reuseExistingServer: false,
    },
  ],
});
