import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const src = new URL("../src/", import.meta.url);

/** The text of the files under `src/` that `keep` accepts, as one string. */
const source = (keep: (file: string) => boolean = () => true): string =>
  readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && keep(entry.name))
    .map((entry) => readFileSync(`${entry.parentPath}/${entry.name}`, "utf8"))
    .join("\n");

test("the game moves the bodies and never writes the node of the lift or of the hero", () => {
  const text = source();
  for (const call of ["useKinematicBody(", "useCharacterController(", ".moveTo(", ".move(", ".followThirdPerson("]) {
    expect(text, `${call} is used`).toContain(call);
  }
  // One node write in the whole game: the turn of the parent of the lift, in its factory.
  expect(text.match(/\.set(Position|Rotation|Scale)\([^\n]*/g)).toEqual([".setRotation(0, Math.SQRT1_2, 0, Math.SQRT1_2);"]);
  const movers = source((file) => file === "Lift.ts" || file === "Hero.ts");
  expect(movers.match(/\b(position|quaternion|rotation)\.(set|copy|x|y|z)\b|\bpose:/g)).toBeNull();
});

test("the game uses composables only: no physics service, no component", () => {
  const text = source();
  expect(text).toContain("@gwenjs/physics3d");
  expect(text.match(/\b(usePhysics3D|useComponent|defineComponent|addComponent|getComponent|useRigidBody|useCollider)\b/g)).toBeNull();
});
