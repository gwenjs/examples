// Runs one game of games/ exactly as CI does: node scripts/run-game.mjs <name>
// Needs node 22+, pnpm 10, git and a logged-in `gh`. Everything it fetches goes in the git-ignored .stack/.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stack = path.join(root, ".stack");
const STACK_REPO = "gwenjs/gwen";
const STACK_BRANCH = "v1-alpha";

// Same list as GWEN_STACK_PUBLISH in .github/workflows/stack-all.yml of gwenjs/gwen. One constant: a new game needs no edit.
const PUBLISH = [
  "renderer-html",
  "input",
  "camera2D",
  "camera3D",
  "cli",
  "renderer-three",
  "assets",
  "audio",
  "inspector",
];

// The commands run in the game folder, after `pnpm install` (done by registry.mjs).
const COMMANDS = [
  "pnpm exec playwright install chromium",
  "pnpm exec gwen build",
  "! grep -q gwen-entry dist/index.html",
  "pnpm exec tsc --noEmit",
  "pnpm exec playwright test",
];

function fail(message) {
  console.error(`run-game: ${message}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.error) fail(`${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`${command} ${args.join(" ")} exited with ${result.status}`);
}

function capture(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.error) fail(`${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`${command} ${args.join(" ")} exited with ${result.status}: ${result.stderr.trim()}`);
  return result.stdout.trim();
}

const game = process.argv[2];
if (!game || game.startsWith("-")) fail("usage: node scripts/run-game.mjs <game>");
const gameDir = path.join(root, "games", game);
if (!existsSync(path.join(gameDir, "package.json"))) fail(`games/${game}/package.json not found`);

// CI runs pnpm 10. pnpm 12.4.1 failed the install on the stack versions (minimumReleaseAge), so fail early.
const pnpmVersion = capture("pnpm", ["--version"]);
if (!pnpmVersion.startsWith("10.")) fail(`pnpm 10 is required (found ${pnpmVersion}). Put a pnpm 10 first on PATH (check with: which -a pnpm)`);

// 1. The latest green push run of ci.yml on v1-alpha (never a pinned id), and its stack-tarballs artifact.
// The list is read without a status filter: the filtered list once answered an old run (05ba3d5), cause not confirmed.
// The order of the list is not trusted: sort by creation date.
const runs = JSON.parse(capture("gh", [
  "run", "list", "--repo", STACK_REPO, "--workflow", "ci.yml", "--branch", STACK_BRANCH,
  "--event", "push", "--limit", "30",
  "--json", "databaseId,headSha,status,conclusion,createdAt",
]));
const green = runs
  .filter((entry) => entry.status === "completed" && entry.conclusion === "success")
  .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
if (!green) fail(`no green push run of ci.yml on ${STACK_BRANCH} in ${STACK_REPO} among the last 30`);
const runId = String(green.databaseId);
const expired = capture("gh", [
  "api", `repos/${STACK_REPO}/actions/runs/${runId}/artifacts?name=stack-tarballs`,
  "--jq", '[.artifacts[] | select(.expired == false)] | length',
]);
if (expired === "0") fail(`no unexpired stack-tarballs artifact on run ${runId} (kept 7 days): re-run ci.yml on ${STACK_BRANCH} in ${STACK_REPO}`);
console.log(`run-game: stack run ${runId} (${green.headSha.slice(0, 9)})`);

mkdirSync(stack, { recursive: true });
const stackDir = path.join(stack, "stack");
rmSync(stackDir, { recursive: true, force: true });
run("gh", ["run", "download", runId, "--repo", STACK_REPO, "--name", "stack-tarballs", "--dir", stackDir]);
if (!existsSync(path.join(stackDir, "stack-manifest.json"))) fail(`${stackDir}/stack-manifest.json not found after the download`);

// 2. The gwen scripts/stack/ at v1-alpha.
const gwenDir = path.join(stack, "gwen");
rmSync(gwenDir, { recursive: true, force: true });
run("git", ["clone", "--depth", "1", "--branch", STACK_BRANCH, "--filter=blob:none", "--sparse", `https://github.com/${STACK_REPO}`, gwenDir]);
run("git", ["-C", gwenDir, "sparse-checkout", "set", "scripts/stack"]);

// 3. registry.mjs rewrites package.json and writes .npmrc in the satellite folder: work on a copy.
const workDir = path.join(stack, "work", game);
rmSync(workDir, { recursive: true, force: true });
const skipped = new Set(["node_modules", "dist", ".gwen", "pnpm-lock.yaml", "test-results", "playwright-report", ".npmrc"]);
// Only the top-level entries of the game folder are skipped, a nested folder with the same name is copied.
cpSync(gameDir, workDir, {
  recursive: true,
  filter: (source) => {
    const [top] = path.relative(gameDir, source).split(path.sep);
    return !skipped.has(top);
  },
});

// 4. Publish the stack and the satellites into a throw-away registry, install the game, run the commands.
// Run from .stack/, not from the repo: a stale .npmrc in the working directory breaks npm publish.
const args = [
  path.join(gwenDir, "scripts/stack/registry.mjs"), "run", "--out", stackDir,
  ...PUBLISH.flatMap((name) => ["--publish", `https://github.com/gwenjs/${name}`]),
  "--satellite", workDir,
  ...COMMANDS.flatMap((command) => ["--cmd", command]),
];
run("node", args, { cwd: stack });
console.log(`run-game: ${game} OK`);
