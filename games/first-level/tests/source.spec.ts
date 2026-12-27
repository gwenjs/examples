import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const src = new URL("../src/", import.meta.url);

/** The text of every file under `src/`, as one string. */
const source = () =>
  readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => readFileSync(`${entry.parentPath}/${entry.name}`, "utf8"))
    .join("\n");

test("one defineCollisions table, and every collider has a group", () => {
  const text = source();
  expect(text.match(/\bdefineCollisions\(/g)?.length).toBe(1);
  // The arguments of each `useBoxCollider(...)` call (and its kin), up to the closing parenthesis.
  const colliders = [...text.matchAll(/\buse[A-Za-z]*Collider\(([^)]*)\)/g)].map((found) => found[1] ?? "");
  expect(colliders.length).toBeGreaterThan(0);
  expect(colliders.filter((args) => !/\bgroup:/.test(args))).toEqual([]);
});

test("the game uses composables only: no physics service, no component", () => {
  const text = source();
  for (const composable of ["useCharacterController", "useKinematicBody", "onMeet", "teleport"]) {
    expect(text, `${composable} is used`).toContain(composable);
  }
  expect(text.match(/\b(usePhysics2D|useRigidBody|useCollider|useComponent|defineComponent)\b/g)).toBeNull();
});

test("the hero is told who it meets and teleports: no sensor, no release of the hero", () => {
  const hero = readFileSync(new URL("actors/Hero.ts", src), "utf8");
  expect(hero).not.toMatch(/\bsensor\b/);
  expect(hero).not.toMatch(/\.release\(/);
});
