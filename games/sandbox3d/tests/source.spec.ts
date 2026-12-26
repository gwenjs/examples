import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The shape of the code, read from the files: no page. The game plays the same, the API shows the short way.

const src = fileURLToPath(new URL("../src/", import.meta.url));

/** Every line of the files of `src/` that `keep` accepts, as `file:line: text`. */
function lines(keep: (file: string) => boolean = () => true): string[] {
  return readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && keep(file))
    .flatMap((file) =>
      readFileSync(src + file, "utf8")
        .split("\n")
        .map((text, index) => `${file}:${index + 1}: ${text}`),
    );
}

test("no actor is defined with an empty prefab", () => {
  // A 3D prefab keeps its `init: set.at3d(...)`: it is not empty.
  expect(lines().filter((line) => line.includes("definePrefab([])"))).toEqual([]);
});

test("no actor has an empty prefab", () => {
  // `definePrefab([], { init })` only places the actor: the place is `spawn(props, { at })`.
  expect(lines().filter((line) => /definePrefab\(\s*\[\s*\]/.test(line))).toEqual([]);
});

test("no addBoxCollider, layer or mask in src", () => {
  // Collision filtering by layer is not used by this game; renderer layers live in gwen.config.ts, not in src.
  expect(lines().filter((line) => /\baddBoxCollider\b|\blayer\s*:|\bmask\s*:/.test(line))).toEqual([]);
});

test("the state and the systems keep no Map and no Set", () => {
  const registry = /\b(new\s+)?(Map|Set|WeakMap|WeakSet)\s*[<(]/;
  const own = (file: string): boolean => file === "state.ts" || file.startsWith("systems/");
  expect(lines(own).filter((line) => registry.test(line))).toEqual([]);
});

test("no actor takes the state of the scene in its props", () => {
  expect(lines((file) => file.startsWith("actors/")).filter((line) => /\bSandboxState\b/.test(line))).toEqual([]);
});
