// Serves the game plus one test plugin, on the port given: the game has one scene and no player action that leaves it.
// The plugin goes in a copy of the sources, so the game itself ships no test hook.
import { spawnSync } from "node:child_process";
import { cpSync, rmSync, symlinkSync } from "node:fs";

const app = ".reenter";
rmSync(app, { recursive: true, force: true });
for (const entry of ["gwen.config.ts", "package.json", "src"]) cpSync(entry, `${app}/${entry}`, { recursive: true });
cpSync("tests/reenter-plugin.ts", `${app}/src/plugins/reenter.ts`);
symlinkSync("../node_modules", `${app}/node_modules`);

for (const args of [["build"], ["preview", "--port", process.argv[2]]]) {
  const { status } = spawnSync("node_modules/.bin/gwen", args, { cwd: app, stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
}
