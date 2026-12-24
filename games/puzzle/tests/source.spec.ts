import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const src = new URL("../src/", import.meta.url);

/** The text of every file under `src/`. */
const sources = () =>
  readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => readFileSync(`${entry.parentPath}/${entry.name}`, "utf8"));

test("no actor goes through an empty prefab", () => {
  expect(sources().filter((text) => /definePrefab\(\s*\[\s*\]/.test(text))).toEqual([]);
});

test("the level state starts again with the scene, with no reset by hand", () => {
  expect(sources().filter((text) => /\bresetState\b/.test(text))).toEqual([]);
});
