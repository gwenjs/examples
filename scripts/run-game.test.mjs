// node --test scripts/*.test.mjs
// Runs a copy of the REAL script as a child process, with fake `gh` and `pnpm` first on PATH, in a temp folder.
// The copy writes its .stack/ in that folder, never in the repo of the developer.
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "run-game.mjs");

const run = (id, sha, status, conclusion, createdAt) => ({ databaseId: id, headSha: sha.padEnd(40, "0"), status, conclusion, createdAt });
const OLD_FILTERED = "51531668423";

// Fake gh. The filtered list (--status) answers an old run, as a late index would. The plain list answers FIXTURE.
const fakeGh = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === "run" && args[1] === "list") {
  const has = (flag, value) => args[args.indexOf(flag) + 1] === value;
  if (!has("--repo", "gwenjs/gwen") || !has("--workflow", "ci.yml") || !has("--branch", "v1-alpha") || !has("--event", "push")) {
    process.stderr.write("fake gh: unexpected run list: " + args.join(" ") + "\\n");
    process.exit(2);
  }
  if (args.includes("--status")) process.stdout.write("${OLD_FILTERED}\\n");
  else process.stdout.write(process.env.FAKE_RUNS);
} else if (args[0] === "api") {
  process.stdout.write("1\\n");
} else {
  process.stderr.write("fake gh stops at: " + args.slice(0, 2).join(" ") + "\\n");
  process.exit(1);
}
`;
const fakePnpm = `#!/usr/bin/env node
process.stdout.write("10.0.0\\n");
`;

function play(runs) {
  const dir = mkdtempSync(path.join(tmpdir(), "run-game-test-"));
  try {
    mkdirSync(path.join(dir, "scripts"));
    cpSync(script, path.join(dir, "scripts", "run-game.mjs"));
    mkdirSync(path.join(dir, "games", "tiny"), { recursive: true });
    writeFileSync(path.join(dir, "games", "tiny", "package.json"), "{}");
    const bin = path.join(dir, "bin");
    mkdirSync(bin);
    for (const [name, body] of [["gh", fakeGh], ["pnpm", fakePnpm]]) {
      writeFileSync(path.join(bin, name), body);
      chmodSync(path.join(bin, name), 0o755);
    }
    return spawnSync(process.execPath, [path.join(dir, "scripts", "run-game.mjs"), "tiny"], {
      encoding: "utf8",
      env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, FAKE_RUNS: JSON.stringify(runs) },
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("announces the latest green run and its commit, even if the filtered list answers an old run", () => {
  // Not in date order on purpose.
  const result = play([
    run(100, "aaaaaaaaa", "completed", "success", "2026-12-26T10:00:00Z"),
    run(400, "dddddddd", "in_progress", null, "2026-12-26T13:00:00Z"),
    run(300, "cccccccc", "completed", "success", "2026-12-26T12:00:00Z"),
    run(350, "eeeeeeee", "completed", "cancelled", "2026-12-26T12:30:00Z"),
    run(200, "bbbbbbbbb", "completed", "success", "2026-12-26T11:00:00Z"),
  ]);
  assert.match(result.stdout, /^run-game: stack run 300 \(cccccccc0\)$/m);
  assert.doesNotMatch(result.stdout, new RegExp(OLD_FILTERED));
  assert.match(result.stderr, /fake gh stops at: run download/);
});

test("no green run in the list: a clear error and a non-zero exit", () => {
  const result = play([
    run(400, "dddddddd", "in_progress", null, "2026-12-26T13:00:00Z"),
    run(350, "eeeeeeee", "completed", "cancelled", "2026-12-26T12:30:00Z"),
  ]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /run-game: no green push run of ci\.yml on v1-alpha in gwenjs\/gwen/);
  assert.doesNotMatch(result.stdout, /stack run/);
});
