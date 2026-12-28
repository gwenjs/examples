// node --test scripts/*.test.mjs
// Runs a copy of the REAL script as a child process, with fake `gh` and `pnpm` first on PATH, in a temp folder.
// The copy writes its .stack/ in that folder, never in the repo of the developer.
// gwenjs/gwen is a small local git repository, put in place of the GitHub URL by the environment. Its latest-run.mjs
// is a stand-in with the same output: the real one has its own tests in gwen, and every CI leg here runs it.
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "run-game.mjs");

const OLD = { databaseId: 52108301767, headSha: "b382c20a1".padEnd(40, "0") };
const NEWEST = { databaseId: 52269486289, headSha: "d41798864".padEnd(40, "0") };

// Fake gh. Every list of runs is old, as seen on 2026-12-28: its newest entry is b382c20a1, not d41798864.
// The list is rebuilt from that run, it is not a raw capture.
const fakeGh = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args[0] === "run" && args[1] === "list") {
  process.stdout.write(${JSON.stringify(JSON.stringify([{ ...OLD, status: "completed", conclusion: "success", createdAt: "2026-12-27T12:26:20Z" }]))});
} else if (args[0] === "api") {
  process.stdout.write("1\\n");
} else {
  process.stderr.write("fake gh stops at: " + args.slice(0, 3).join(" ") + "\\n");
  process.exit(1);
}
`;
const fakePnpm = `#!/usr/bin/env node
process.stdout.write("10.0.0\\n");
`;

const FOUND = `
if (process.argv.slice(2).join(" ") !== "--branch v1-alpha") throw new Error("unexpected arguments");
console.error("gwen commit ${NEWEST.headSha} (v1-alpha), run ${NEWEST.databaseId}");
process.stdout.write("run-id=${NEWEST.databaseId}\\nsha=${NEWEST.headSha}\\n");
`;
const NOT_FOUND = `
console.error("::error::no green push run of ci.yml on v1-alpha in gwenjs/gwen");
process.exitCode = 1;
`;

/** @param {string | undefined} latestRun Text of scripts/stack/latest-run.mjs in gwen. Undefined: gwen has no such file. */
function play(latestRun) {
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
    const gwen = path.join(dir, "gwen-origin");
    mkdirSync(path.join(gwen, "scripts", "stack"), { recursive: true });
    writeFileSync(path.join(gwen, "scripts", "stack", "registry.mjs"), "");
    if (latestRun !== undefined) writeFileSync(path.join(gwen, "scripts", "stack", "latest-run.mjs"), latestRun);
    for (const args of [
      ["init", "--quiet", "--initial-branch=v1-alpha"],
      ["config", "uploadpack.allowFilter", "true"],
      ["add", "."],
      ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "gwen"],
    ]) {
      const git = spawnSync("git", ["-C", gwen, ...args], { encoding: "utf8" });
      assert.equal(git.status, 0, git.stderr);
    }
    return spawnSync(process.execPath, [path.join(dir, "scripts", "run-game.mjs"), "tiny"], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}${path.delimiter}${process.env.PATH}`,
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: `url.file://${gwen}.insteadOf`,
        GIT_CONFIG_VALUE_0: "https://github.com/gwenjs/gwen",
      },
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("an old list of runs: takes the newest green run and prints its commit", () => {
  const result = play(FOUND);
  assert.match(result.stdout, /^run-game: stack run 52269486289 \(d41798864\)$/m);
  assert.match(result.stderr, /fake gh stops at: run download 52269486289/);
});

test("the lookup finds nothing: its message is shown and no stack is downloaded", () => {
  const result = play(NOT_FOUND);
  assert.match(result.stderr, /no green push run of ci\.yml on v1-alpha in gwenjs\/gwen/);
  assert.match(result.stderr, /run-game: scripts\/stack\/latest-run\.mjs found no stack run/);
  assert.doesNotMatch(result.stderr, /run download/);
  assert.doesNotMatch(result.stdout, /stack run/);
  assert.equal(result.status, 1);
});

test("a gwen with no latest-run.mjs: stops and says what to do", () => {
  const result = play(undefined);
  assert.match(result.stderr, /run-game: scripts\/stack\/latest-run\.mjs not found in gwenjs\/gwen v1-alpha.*run the command again/);
  assert.doesNotMatch(result.stderr, /run download/);
  assert.equal(result.status, 1);
});
