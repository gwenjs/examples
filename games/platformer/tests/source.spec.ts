import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The shape of the code, read from the files: no page. The game plays the same, the API shows the short way.

const src = fileURLToPath(new URL("../src/", import.meta.url));

/** Every line of every file of `src/`, as `file:line: text`. */
function lines(): string[] {
  return readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .flatMap((file) =>
      readFileSync(src + file, "utf8")
        .split("\n")
        .map((text, index) => `${file}:${index + 1}: ${text}`),
    );
}

test("no actor is defined with an empty prefab", () => {
  expect(lines().filter((line) => line.includes("definePrefab([])"))).toEqual([]);
});

test("no module keeps a Map or a Set of actors", () => {
  expect(lines().filter((line) => /\bnew (Map|Set|WeakMap|WeakSet)\b/.test(line))).toEqual([]);
});
