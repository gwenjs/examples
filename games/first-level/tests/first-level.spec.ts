import { expect, test, type Page } from "@playwright/test";

// The page clock is the test's: one `runFor(FRAME)` is one frame of the game, however slow the machine is.
// The numbers below are the ones of `src/` (size of the hero, the floor, the walk of the enemy), read here in screen pixels.

const FRAME = 16;
/** The screen is 1280 px wide (the Playwright default): the world x 0 is at 640. */
const HALF_SCREEN = 640;
const HALF_HEIGHT = 360;
/** Slack for the sub-pixel rounding of the DOM boxes, in pixels. */
const TOLERANCE = 3;
/** The hero and the enemy are 40 px boxes. */
const SIZE = 40;
/** The enemy walks between these two world x, in pixels. The centre of the screen is the world x 0. */
const ENEMY_LEFT = 120;
const ENEMY_RIGHT = 420;
/** Frames between the jump and the landing on a walking enemy: about 0.75 s of flight. */
const FLIGHT = 43;

type Box = { x: number; y: number; width: number; height: number };
type Look = {
  heroes: number;
  hero: Box | null;
  enemies: number;
  enemy: Box | null;
  platform: Box | null;
  coins: number;
  coin: Box | null;
  floor: Box | null;
  score: string | null;
};

/** What the player sees now: the boxes of the DOM, in screen pixels. */
function look(page: Page): Promise<Look> {
  return page.evaluate(() => {
    const rect = (selector: string): Box | null => {
      const found = document.querySelector(selector)?.getBoundingClientRect();
      return found ? { x: found.x, y: found.y, width: found.width, height: found.height } : null;
    };
    const count = (selector: string): number => document.querySelectorAll(selector).length;
    return {
      heroes: count("[data-hero]"),
      hero: rect("[data-hero]"),
      enemies: count("[data-enemy]"),
      enemy: rect("[data-enemy]"),
      platform: rect("[data-platform]"),
      coins: count("[data-coin]"),
      coin: rect("[data-coin]"),
      floor: rect('[data-block="floor"]'),
      score: document.querySelector("[data-score]")?.textContent ?? null,
    };
  });
}

function must<T>(value: T | null, name: string): T {
  if (value === null) throw new Error(`${name} is not on the page`);
  return value;
}

const middle = (box: Box): number => box.x + box.width / 2;
const feet = (box: Box): number => box.y + box.height;

/** One frame of the game, then what is on the screen. */
async function frame(page: Page): Promise<Look> {
  await page.clock.runFor(FRAME);
  return look(page);
}

/** Frames until `done`; the test fails, with `what`, if it is not true after `max` frames. */
async function until(page: Page, done: (now: Look) => boolean, what: string, max = 600): Promise<Look> {
  let now = await look(page);
  for (let index = 0; index < max && !done(now); index++) now = await frame(page);
  expect(done(now), `not reached in ${max} frames: ${what}`).toBe(true);
  return now;
}

/** Opens the game on the paused clock and lets the hero settle on the floor. */
async function open(page: Page): Promise<Look> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");
  await until(page, (now) => now.hero !== null && now.floor !== null, "the hero and the floor are drawn", 120);
  let now = await look(page);
  for (let index = 0; index < 30; index++) now = await frame(page);
  return now;
}

test("the right arrow moves the hero right and it stays on the ground", async ({ page }) => {
  const first = await open(page);
  const start = middle(must(first.hero, "hero"));
  const floor = must(first.floor, "floor");
  const bottoms: number[] = [];
  await page.keyboard.down("ArrowRight");
  try {
    for (let index = 0; index < 60; index++) bottoms.push(feet(must((await frame(page)).hero, "hero")));
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  const end = middle(must((await look(page)).hero, "hero"));
  expect(end - start).toBeGreaterThan(150);
  expect(bottoms.filter((bottom) => Math.abs(bottom - floor.y) > TOLERANCE)).toEqual([]);
});

test("Space makes the hero jump and it comes back to the ground", async ({ page }) => {
  const first = await open(page);
  const floor = must(first.floor, "floor");
  let top = must(first.hero, "hero").y;
  const standing = top;
  await page.keyboard.down("Space");
  try {
    for (let index = 0; index < 10; index++) top = Math.min(top, must((await frame(page)).hero, "hero").y);
  } finally {
    await page.keyboard.up("Space");
  }
  const landed = await until(
    page,
    (now) => {
      top = Math.min(top, now.hero?.y ?? top);
      return now.hero !== null && Math.abs(feet(now.hero) - floor.y) <= TOLERANCE;
    },
    "the hero is back on the floor",
  );
  expect(standing - top).toBeGreaterThan(100);
  expect(Math.abs(must(landed.hero, "hero").y - standing)).toBeLessThanOrEqual(TOLERANCE);
});

test("the hero on the moving platform moves with it", async ({ page }) => {
  await open(page);
  // Walk under the platform, stop, and jump straight up: the hero goes up through the platform and comes down on it.
  const under = (now: Look): boolean =>
    now.hero !== null && now.platform !== null && Math.abs(middle(now.hero) - middle(now.platform)) < 12;
  await page.keyboard.down("ArrowRight");
  try {
    await until(page, under, "the hero is under the platform");
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await page.keyboard.down("Space");
  try {
    await frame(page);
  } finally {
    await page.keyboard.up("Space");
  }
  let before: Look | null = null;
  const onPlatform = (now: Look): boolean => {
    const stands =
      now.hero !== null &&
      now.platform !== null &&
      Math.abs(feet(now.hero) - now.platform.y) <= TOLERANCE &&
      Math.abs(middle(now.hero) - middle(now.platform)) < now.platform.width / 2;
    // Settled: the hero did not move up or down since the last frame.
    const settled = stands && before?.hero != null && Math.abs(before.hero.y - (now.hero?.y ?? 0)) < 0.5;
    before = now;
    return settled;
  };
  const arrived = await until(page, onPlatform, "the hero stands on the platform");
  const hero0 = middle(must(arrived.hero, "hero"));
  const platform0 = middle(must(arrived.platform, "platform"));
  let now = arrived;
  for (let index = 0; index < 30; index++) now = await frame(page);
  const hero = must(now.hero, "hero");
  const platform = must(now.platform, "platform");
  // The platform went somewhere, the hero went as far, and it still stands on it.
  expect(Math.abs(middle(platform) - platform0)).toBeGreaterThan(10);
  expect(Math.abs(middle(hero) - hero0 - (middle(platform) - platform0))).toBeLessThan(TOLERANCE);
  expect(Math.abs(feet(hero) - platform.y)).toBeLessThanOrEqual(TOLERANCE);
});

test("a hero that stays on the coin keeps a score of 1", async ({ page }) => {
  const first = await open(page);
  expect(first.score).toBe("Score 0");
  const coin = must(first.coin, "coin");
  await page.keyboard.down("ArrowRight");
  try {
    await until(page, (now) => now.score === "Score 1", "the score is 1");
    // On the coin: its place is under the hero's centre.
    await until(page, (now) => now.hero !== null && middle(now.hero) >= middle(coin), "the hero is on the coin");
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  const scores: (string | null)[] = [];
  const places: number[] = [];
  for (let index = 0; index < 60; index++) {
    const now = await frame(page);
    scores.push(now.score);
    places.push(middle(must(now.hero, "hero")));
  }
  expect(places.filter((place) => place < coin.x || place > coin.x + coin.width)).toEqual([]);
  expect(scores.filter((score) => score !== "Score 1")).toEqual([]);
});

test("the coin is taken once: it is gone and a second pass gives nothing", async ({ page }) => {
  const first = await open(page);
  const coin = must(first.coin, "coin");
  await page.keyboard.down("ArrowRight");
  try {
    await until(page, (now) => now.hero !== null && middle(now.hero) > coin.x + coin.width + SIZE, "the hero is past the coin");
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await page.keyboard.down("ArrowLeft");
  try {
    await until(page, (now) => now.hero !== null && middle(now.hero) < coin.x - SIZE, "the hero came back over the coin");
  } finally {
    await page.keyboard.up("ArrowLeft");
  }
  const now = await look(page);
  expect(now.coins).toBe(0);
  expect(now.score).toBe("Score 1");
});

/** The hero lands with its centre `aim` px left of the centre of the enemy (0: right over it; 14: its left part; -14: its right part). */
async function landOnEnemy(page: Page, aim: number): Promise<void> {
  const first = await open(page);
  const start = middle(must(first.hero, "hero"));
  const seen: number[] = [];
  const walked: number[] = [];
  let now = first;
  let jumped = false;
  let released = false;
  await page.keyboard.down("ArrowRight");
  try {
    for (let index = 0; index < 600 && now.enemy !== null; index++) {
      now = await frame(page);
      // Space was down for exactly one frame.
      if (jumped && !released) {
        await page.keyboard.up("Space");
        released = true;
      }
      expect(now.heroes, "one hero on the page at each frame").toBe(1);
      const hero = middle(must(now.hero, "hero"));
      if (now.enemy === null) break;
      seen.push(middle(now.enemy));
      walked.push(hero);
      const n = seen.length;
      if (jumped || n < 11) continue;
      // Both speeds, in pixels per frame, from the last ten frames. Jump when the flight ends over the enemy.
      const enemySpeed = ((seen[n - 1] ?? 0) - (seen[n - 11] ?? 0)) / 10;
      const heroSpeed = ((walked[n - 1] ?? 0) - (walked[n - 11] ?? 0)) / 10;
      const gap = (seen[n - 1] ?? 0) - hero + (enemySpeed - heroSpeed) * FLIGHT;
      if (Math.abs(gap - aim) < 6) {
        await page.keyboard.down("Space");
        jumped = true;
      }
    }
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }
  expect(now.enemy, "the enemy is gone").toBeNull();
  const landing = middle(must(now.hero, "hero"));
  const floor = must(first.floor, "floor");
  // The hero is where it landed: it did not go back to the start.
  expect(landing - start).toBeGreaterThan(200);
  let end = now;
  for (let index = 0; index < 60; index++) end = await frame(page);
  const hero = must(end.hero, "hero");
  expect(Math.abs(middle(hero) - landing)).toBeLessThan(15);
  expect(Math.abs(feet(hero) - floor.y)).toBeLessThanOrEqual(TOLERANCE);
}

test("the hero that lands on the enemy removes it and stays where it is", async ({ page }) => {
  await landOnEnemy(page, 0);
});

test("a landing near the left edge of the enemy removes it too, the hero is not sent back", async ({ page }) => {
  await landOnEnemy(page, 14);
});

test("a landing near the right edge of the enemy removes it too", async ({ page }) => {
  await landOnEnemy(page, -14);
});

test("the hero that catches up with the enemy from behind goes back to the start", async ({ page }) => {
  const first = await open(page);
  const start = middle(must(first.hero, "hero"));
  // The hero runs at once: it reaches the enemy in the middle of the walk, both going right.
  const heroes: number[] = [];
  const enemies: number[] = [];
  let now = first;
  let near = -1;
  let seen = now;
  await page.keyboard.down("ArrowRight");
  try {
    for (let index = 0; index < 700 && near < 0; index++) {
      now = await frame(page);
      if (now.hero === null || now.enemy === null) continue;
      heroes.push(middle(now.hero));
      enemies.push(middle(now.enemy) - HALF_SCREEN);
      // The gap between the two boxes, in pixels.
      if (Math.abs(now.enemy.x - now.hero.x - SIZE) < 8) near = index;
    }
    // The key stays down until the hero is sent back, at most 10 frames later.
    seen = now;
    for (let index = 0; index < 10 && !(seen.hero !== null && Math.abs(middle(seen.hero) - start) < 10); index++) seen = await frame(page);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  expect(near, "the hero came within 8 px of the back of the enemy").toBeGreaterThanOrEqual(0);
  const n = heroes.length;
  // Both go right at that frame, in the middle of the walk.
  expect((heroes[n - 1] ?? 0) - (heroes[n - 6] ?? 0)).toBeGreaterThan(5);
  expect((enemies[n - 1] ?? 0) - (enemies[n - 6] ?? 0)).toBeGreaterThan(3);
  expect(enemies[n - 1] ?? 0).toBeGreaterThan(ENEMY_LEFT + 20);
  expect(enemies[n - 1] ?? 0).toBeLessThan(ENEMY_RIGHT - 20);
  // Within 10 frames the hero is back at the start, and the enemy is still there.
  expect(seen.hero === null ? Number.NaN : Math.abs(middle(seen.hero) - start)).toBeLessThan(10);
  expect(seen.enemies).toBe(1);
});

/** The hero walks right from the start and stands still here, in the middle of the walk of the enemy (world x 200). */
const STAND = HALF_SCREEN + 200;

/** The hero walks to `STAND` and waits there until the enemy walks into it. Returns the frame of the hit. */
async function runIntoEnemy(page: Page, first: Look, onFrame: (now: Look) => void): Promise<number> {
  const start = middle(must(first.hero, "hero"));
  let away = false;
  let last = start;
  let hit = -1;
  let standing = false;
  await page.keyboard.down("ArrowRight");
  try {
    for (let index = 0; index < 600 && hit < 0; index++) {
      const now = await frame(page);
      onFrame(now);
      const hero = now.hero === null ? null : middle(now.hero);
      if (hero !== null && hero >= STAND && !standing) {
        standing = true;
        await page.keyboard.up("ArrowRight");
      }
      if (hero !== null && hero - start > 200) away = true;
      // A hero that is gone or far to the left of where it stands was sent back.
      if (away && (hero === null || hero < last - 50)) hit = index;
      if (hero !== null) last = hero;
    }
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  expect(hit, "the hero was hit by the enemy").toBeGreaterThanOrEqual(0);
  return hit;
}

test("the hero that touches the enemy from the side goes back to the start and the enemy is still there", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  const first = await open(page);
  const start = middle(must(first.hero, "hero"));
  const heroes: number[] = [];
  const strays: number[] = [];
  let now = first;
  const hit = await runIntoEnemy(page, first, (seen) => {
    now = seen;
    heroes.push(seen.heroes);
  });
  // From the hit on, no frame shows the hero away from the start: not in the middle of the screen either.
  for (let index = 0; index < 30; index++) {
    if (now.hero !== null && Math.abs(middle(now.hero) - start) >= 10) strays.push(index);
    heroes.push(now.heroes);
    now = await frame(page);
  }
  expect(hit).toBeGreaterThan(0);
  expect(strays).toEqual([]);
  expect(Math.abs(middle(must(now.hero, "hero")) - start)).toBeLessThan(10);
  expect(now.enemies).toBe(1);
  // One touch, one new hero: never two on the page, at no frame.
  expect(heroes.filter((count) => count > 1)).toEqual([]);
  expect(heroes.at(-1)).toBe(1);
  expect(errors).toEqual([]);
});

test("a hero sent back is the same element, on the page at every frame", async ({ page }) => {
  const first = await open(page);
  const start = middle(must(first.hero, "hero"));
  await page.evaluate(() => document.querySelector("[data-hero]")?.setAttribute("data-mark", "first"));
  const marked = (): Promise<number> => page.evaluate(() => document.querySelectorAll("[data-hero][data-mark]").length);
  await runIntoEnemy(page, first, () => {});
  const counts: number[] = [];
  let now = await look(page);
  for (let index = 0; index < 30; index++) {
    counts.push(await marked());
    now = await frame(page);
  }
  expect(Math.abs(middle(must(now.hero, "hero")) - start)).toBeLessThan(10);
  // The marked element is the only hero, at each frame: it was not removed, nor replaced.
  expect(counts.filter((count) => count !== 1)).toEqual([]);
  expect(now.heroes).toBe(1);
});

test("the enemy hit from the side in the middle of its walk goes on the same way at the same speed", async ({ page }) => {
  const first = await open(page);
  const places: number[] = [];
  const hit = await runIntoEnemy(page, first, (now) => places.push(middle(must(now.enemy, "enemy")) - HALF_SCREEN));
  const at = places[hit] ?? Number.NaN;
  // Away from both ends: a turn at an end could not be told from a turn at the hit.
  expect(at).toBeGreaterThan(ENEMY_LEFT + 60);
  expect(at).toBeLessThan(ENEMY_RIGHT - 60);
  // Pixels per frame over ten frames, before the contact and after it.
  const before = ((places[hit - 2] ?? 0) - (places[hit - 12] ?? 0)) / 10;
  for (let index = 0; index < 700; index++) places.push(middle(must((await frame(page)).enemy, "enemy")) - HALF_SCREEN);
  const after = ((places[hit + 20] ?? 0) - (places[hit + 10] ?? 0)) / 10;
  expect(Math.sign(after)).toBe(Math.sign(before));
  expect(after / before).toBeGreaterThan(0.8);
  expect(after / before).toBeLessThan(1.25);
  // A full lap at 100 px/s of game time takes about 390 frames of the page clock: both ends again.
  expect(Math.min(...places.slice(hit))).toBeLessThan(ENEMY_LEFT + TOLERANCE);
  expect(Math.max(...places.slice(hit))).toBeGreaterThan(ENEMY_RIGHT - TOLERANCE);
});

test("every actor is drawn at its place from its first frame", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");
  // Where the level puts them, in screen pixels (the centre of the screen is the world (0, 0)).
  const places: Record<string, { x: number; y: number }> = {
    hero: { x: HALF_SCREEN - 500, y: HALF_HEIGHT + 279 },
    enemy: { x: HALF_SCREEN + 270, y: HALF_HEIGHT + 279 },
    platform: { x: HALF_SCREEN - 280, y: HALF_HEIGHT + 230 },
    coin: { x: HALF_SCREEN - 100, y: HALF_HEIGHT + 285 },
  };
  const firstSeen = new Map<string, number>();
  const strays: string[] = [];
  for (let index = 0; index < 60; index++) {
    const now = await frame(page);
    const drawn: [string, Box | null][] = [["hero", now.hero], ["enemy", now.enemy], ["platform", now.platform], ["coin", now.coin]];
    for (const [name, box] of drawn) {
      const place = places[name];
      if (box === null || place === undefined) continue;
      const since = index - (firstSeen.get(name) ?? index);
      firstSeen.set(name, index - since);
      // The enemy and the platform start walking, 1.5 px a frame: five frames stay inside the slack.
      if (since < 5 && Math.hypot(middle(box) - place.x, box.y + box.height / 2 - place.y) > 12) strays.push(`${name} at frame ${index}`);
    }
  }
  expect([...firstSeen.keys()].sort()).toEqual(["coin", "enemy", "hero", "platform"]);
  expect(strays).toEqual([]);
});
