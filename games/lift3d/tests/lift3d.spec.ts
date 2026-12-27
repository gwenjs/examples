import { expect, test } from "@playwright/test";
import { colours, hold, lastShot, open, play, project, shots, until, type Pose, type Shot } from "./drawn";

// The place of the lift, by hand, from the pose of its parent (`src/scenes/Yard.ts`):
//   the parent is at (1, 1, 4), turned a quarter about y, twice as big; the lift is at (2, -0.4, 1.5) in it.
//   scaled by 2: (4, -0.8, 3). A quarter turn about y sends (x, y, z) to (z, y, -x): (3, -0.8, -4).
//   moved by the parent: (1 + 3, 1 - 0.8, 4 - 4) = (4, 0.2, 0). The lift then rises 3 m: 0.2 + 3 = 3.2.
const LIFT_X = 4;
const LIFT_Z = 0;
const LOW = 0.2;
const HIGH = 3.2;
/** The lift is 0.2 m thick, the capsule of the hero 1.6 m tall. */
const HALF_LIFT = 0.1;
const HALF_HERO = 0.8;
/** The lift starts with the turn of its parent, a quarter about y, and turns a quarter more while it rises. */
const START_YAW = Math.PI / 2;
const TURN = Math.PI / 2;
/** A full trip of the lift is 10 s: 625 frames of 16 ms, and some more. */
const TRIP = 660;
/** Slack for a 32-bit float and the blend between two steps, in metres. */
const NEAR = 0.01;
/** The hero hovers over the ground by its skin, 0.02 m. */
const SKIN = 0.05;

const feet = ({ hero }: Shot): number => hero.y - HALF_HERO;
const top = ({ lift }: Shot): number => lift.y + HALF_LIFT;
const low = ({ lift }: Shot): boolean => lift.y < LOW + NEAR;
const high = ({ lift }: Shot): boolean => lift.y > HIGH - NEAR;

/** The angle between the rotation of `pose` and a turn of `yaw` about y, in radians. */
function gapToYaw({ q }: Pose, yaw: number): number {
  const dot = Math.abs(q.y * Math.sin(yaw / 2) + q.w * Math.cos(yaw / 2));
  return 2 * Math.acos(Math.min(1, dot));
}

test("the drawn lift goes up and comes back down between its two world heights", async ({ page }) => {
  await open(page);
  await play(page, TRIP);
  const all = await shots(page);
  const heights = all.map((shot) => shot.lift.y);
  expect(Math.abs(Math.min(...heights) - LOW)).toBeLessThan(NEAR);
  expect(Math.abs(Math.max(...heights) - HIGH)).toBeLessThan(NEAR);
  // Low, then high, then low again.
  const up = all.findIndex(high);
  expect(all.slice(0, up).some(low)).toBe(true);
  expect(all.slice(up).some(low)).toBe(true);
  // Straight up, and as big as its parent makes it.
  expect(all.filter(({ lift }) => Math.hypot(lift.x - LIFT_X, lift.z - LIFT_Z) > NEAR)).toEqual([]);
  expect(all.filter(({ lift: { scale } }) => Math.hypot(scale.x - 2, scale.y - 2, scale.z - 2) > NEAR)).toEqual([]);
});

test("the drawn lift turns a quarter about y while it rises", async ({ page }) => {
  await open(page);
  await play(page, TRIP);
  const all = await shots(page);
  // The asked angle follows the height: a quarter at the bottom, a half turn at the top.
  const gaps = all.map(({ lift }) => gapToYaw(lift, START_YAW + ((lift.y - LOW) / (HIGH - LOW)) * TURN));
  expect(Math.max(...gaps)).toBeLessThan(0.02);
  const atTop = all.filter(high);
  expect(atTop.length).toBeGreaterThan(0);
  expect(atTop.filter(({ lift }) => gapToYaw(lift, START_YAW + TURN) > 0.02)).toEqual([]);
});

test("the arrow keys move the drawn hero, which stands on the floor", async ({ page }) => {
  await open(page);
  await play(page, 30);
  // 4 m/s for 30 frames of 16 ms: 1.92 m.
  for (const [key, x, z] of [["ArrowRight", 1.92, 0], ["ArrowLeft", -1.92, 0], ["ArrowUp", 0, -1.92], ["ArrowDown", 0, 1.92]] as const) {
    const before = (await lastShot(page)).hero;
    const walk = await hold(page, key, 30);
    walk.push(...(await play(page, 5)));
    const after = (await lastShot(page)).hero;
    expect(Math.hypot(after.x - before.x - x, after.z - before.z - z), key).toBeLessThan(0.2);
    // The top of the floor is y = 0.
    expect(walk.map(feet).filter((y) => y < 0 || y > SKIN), key).toEqual([]);
  }
});

test("the hero that stands on the lift goes up with it", async ({ page }) => {
  await open(page);
  // The lift has just come down: it stays there for 3 s, and the hero needs 1 s.
  await until(page, high, "the lift is at the top");
  await until(page, low, "the lift is back");
  await page.keyboard.down("ArrowRight");
  try {
    await until(page, ({ hero }) => hero.x > LIFT_X - 0.2, "the hero is over the lift");
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await play(page, 10);
  const start = (await shots(page)).length;
  await until(page, high, "the lift is at the top again");
  await play(page, 30);
  const ride = (await shots(page)).slice(start);
  // On the lift in every picture of the ride. Measured: 2 mm in it in one picture, when the lift leaves the floor.
  expect(ride.map((shot) => feet(shot) - top(shot)).filter((gap) => gap < -NEAR || gap > 0.1)).toEqual([]);
  expect(Math.abs(feet(await lastShot(page)) - (HIGH + HALF_LIFT))).toBeLessThan(SKIN);
});

test("the camera follows the hero, which stays in the middle of the picture", async ({ page }) => {
  await open(page);
  await play(page, 60);
  const before = await lastShot(page);
  await hold(page, "ArrowLeft", 60);
  await play(page, 120);
  const after = await lastShot(page);
  // 60 frames at 4 m/s: 3.84 m. The camera went as far as the hero.
  expect(before.hero.x - after.hero.x).toBeGreaterThan(3);
  expect(Math.abs(after.camera.x - before.camera.x - (after.hero.x - before.hero.x))).toBeLessThan(0.05);
  // At rest it is 5 m over the hero and 9 m in front of it.
  const { camera, hero } = after;
  expect(Math.hypot(camera.x - hero.x, camera.y - hero.y - 5, camera.z - hero.z - 9)).toBeLessThan(0.05);
  const places = (await shots(page)).map((shot) => project(shot, shot.hero));
  expect(places.filter(({ x, y }) => Math.abs(x) > 0.25 || Math.abs(y) > 0.25)).toEqual([]);
});

test("the pixels of the hero and of the lift are where the camera sees them", async ({ page }) => {
  await open(page);
  /** Orange at the hero and blue on the lift, and neither next to them. */
  const look = async (): Promise<void> => {
    const shot = await lastShot(page);
    const { hero, lift } = shot;
    const lid = { x: lift.x, y: top(shot), z: lift.z };
    const seen = await colours(page, shot, [hero, { ...hero, x: hero.x - 0.6 }, lid, { ...lid, x: lid.x + 2.2 }]);
    const names = seen.map(({ r, b }) => (r > b + 60 ? "orange" : b > r + 60 ? "blue" : "other"));
    expect(names).toEqual(["orange", "other", "blue", "other"]);
  };
  await play(page, 30);
  expect(low(await lastShot(page))).toBe(true);
  await look();
  await hold(page, "ArrowLeft", 30);
  const second = await until(page, high, "the lift is at the top");
  expect(second.hero.x).toBeLessThan(-1.5);
  await play(page, 30);
  await look();
});

test("the hero that walks off the floor comes back to the start", async ({ page }) => {
  await open(page);
  await play(page, 30);
  const start = (await lastShot(page)).hero;
  await page.keyboard.down("ArrowLeft");
  try {
    await until(page, ({ hero }) => hero.y < -1, "the hero falls");
  } finally {
    await page.keyboard.up("ArrowLeft");
  }
  await until(page, ({ hero }) => hero.y > 0, "the hero is back");
  await play(page, 30);
  const { hero } = await lastShot(page);
  expect(Math.hypot(hero.x - start.x, hero.y - start.y, hero.z - start.z)).toBeLessThan(NEAR);
});
