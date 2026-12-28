import { expect, test } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// These tests read the source of the game: no page, no browser.
const SRC = fileURLToPath(new URL("../src/", import.meta.url));

/** Every `.ts` file under `src/<folder>`, as `[path relative to src, text]`. */
function sources(folder = ""): [string, string][] {
  return readdirSync(`${SRC}${folder}`, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".ts"))
    .map((name): [string, string] => [`${folder}${name}`, readFileSync(`${SRC}${folder}${name}`, "utf8")]);
}

/** The files of `src/<folder>` whose text matches `pattern`. */
function filesMatching(pattern: RegExp, folder = ""): string[] {
  return sources(folder)
    .filter(([, text]) => pattern.test(text))
    .map(([name]) => name);
}

test("no actor has an empty prefab", () => {
  expect(filesMatching(/definePrefab\(\s*\[\s*\]/)).toEqual([]);
});

test("no pool in the props of an actor", () => {
  expect(filesMatching(/\bActorPool\b/, "actors/")).toEqual([]);
  expect(filesMatching(/^\s+(pool|bullets)\??:/m, "actors/")).toEqual([]);
});

test("no registry file and no module-level Map in src", () => {
  expect(existsSync(`${SRC}registry.ts`)).toBe(false);
  expect(filesMatching(/^(export )?(const|let) .*\bnew (Map|Set|WeakMap)\b/m)).toEqual([]);
});

test("the state of a run is a scene store, with no reset by hand", () => {
  expect(filesMatching(/\bresetRun\b/)).toEqual([]);
  expect(filesMatching(/defineStore\([^]*scope: "scene"/)).toEqual(["state.ts"]);
});

test("no addBoxCollider, layer or mask in src", () => {
  expect(filesMatching(/\baddBoxCollider\b|\blayer:|\bmask:/)).toEqual([]);
});

test("kinematic-box.ts is gone", () => {
  expect(existsSync(`${SRC}kinematic-box.ts`)).toBe(false);
});

test("the input contexts are given by name, not as a list", () => {
  expect(filesMatching(/\bcontexts:\s*\[/)).toEqual([]);
  expect(filesMatching(/\bcontexts:\s*\{\s*gameplay: GameplayContext\b/)).toEqual(["input.ts"]);
});

test("the config gives no layers to physics2d", () => {
  const config = readFileSync(fileURLToPath(new URL("../gwen.config.ts", import.meta.url)), "utf8");
  expect(config).not.toMatch(/physics2d\([^)]*\blayers\b/);
});
