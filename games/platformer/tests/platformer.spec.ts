import { expect, test, type Locator, type Page } from "@playwright/test";
import { level2 } from "../src/levels/data";

/** Pixels per metre of the game: the platform of level 1 is one metre high. */
const PLATFORM_HEIGHT = 50;
/** Slack for the sub-pixel rounding of the DOM boxes. */
const TOLERANCE = 4;
/** The player is over the step when its centre is at least this far past the near edge, in pixels. */
const EDGE = 30;

type Box = { x: number; y: number; width: number; height: number };
/** The boxes of level 2 that the carry test reads in one go. */
type Scan = { player: Box; mover: Box; step: Box; slabs: Box[] };

async function box(locator: Locator): Promise<Box> {
  const found = await locator.first().boundingBox();
  if (!found) throw new Error("element has no box");
  return found;
}

/** The player box once it stopped moving: two reads, one animation frame apart. */
async function settledPlayer(page: Page, player: Locator): Promise<Box | null> {
  const before = await box(player);
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const after = await box(player);
  return Math.abs(after.y - before.y) < 0.5 && Math.abs(after.x - before.x) < 0.5 ? after : null;
}

test("jumping onto a platform raises the player", async ({ page }) => {
  await page.goto("/");
  const player = page.locator("[data-player]");
  const ground = page.locator('[data-block="ground"]');
  const step = page.locator('[data-block="step"]').first();
  await expect(player).toBeVisible();

  // On the ground, the bottom of the player touches the top of the ground.
  const rise = async () => (await box(ground)).y - ((await box(player)).y + (await box(player)).height);
  await expect
    .poll(async () => Math.abs(await rise()), { timeout: 15_000 })
    .toBeLessThanOrEqual(TOLERANCE);

  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  try {
    // Running and jumping, the player gets over the step. The condition stays true once reached: the player
    // keeps running right, so a poll that comes late still sees it. It is sampled every 50 ms (the window
    // before the far edge of the step lasts more than a second at 6 m/s).
    await expect
      .poll(
        async () => {
          const p = await box(player);
          const s = await box(step);
          return p.x + p.width / 2 >= s.x + EDGE;
        },
        { intervals: [50], timeout: 15_000 },
      )
      .toBe(true);
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }

  // The keys are up: the player falls straight down and comes to rest on the step, one platform height
  // above the ground. A player at the top of its jump is above the ground by more than that.
  await expect
    .poll(
      async () => {
        if ((await settledPlayer(page, player)) === null) return false;
        return Math.abs((await rise()) - PLATFORM_HEIGHT) <= TOLERANCE;
      },
      { intervals: [50], timeout: 15_000 },
    )
    .toBe(true);
});

test("the coins of level 1 reach the HUD of level 2", async ({ page }) => {
  await page.goto("/");
  const level = page.locator("[data-hud-level]");
  const coins = page.locator("[data-hud-coins]");
  // Zero: the first scene is entered with no params, the HUD starts at 0.
  await expect(level).toHaveText("Level 1");
  await expect(coins).toHaveText("Coins 0");

  // The last count read on level 1, sampled every 50 ms: a coin and the flag are more than a second apart.
  let carried = -1;
  let arrived = -1;
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  try {
    await expect
      .poll(
        async () => {
          const hud = await page.evaluate(() => ({
            level: document.querySelector("[data-hud-level]")?.textContent ?? null,
            coins: document.querySelector("[data-hud-coins]")?.textContent ?? null,
          }));
          const count = hud.coins === null ? -1 : Number(hud.coins.replace("Coins ", ""));
          if (hud.level === "Level 1") carried = count;
          if (hud.level === "Level 2") arrived = count;
          return hud.level;
        },
        { intervals: [50], timeout: 45_000 },
      )
      .toBe("Level 2");
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }

  // The run picks coins up on level 1: a level 2 that starts at 0 lost the params of the navigation.
  expect(carried).toBeGreaterThan(0);
  expect(arrived).toBe(carried);
});

test("reaching the flag loads level 2", async ({ page }) => {
  await page.goto("/");
  const level = page.locator("[data-hud-level]");
  await expect(level).toHaveText("Level 1");

  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  try {
    // The HUD node is absent while the scene swaps: the poll reads null then.
    await expect
      .poll(async () => ((await level.count()) > 0 ? await level.first().textContent() : null), { timeout: 45_000 })
      .toBe("Level 2");
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }
});

/** The actors on the page, counted by kind. */
const actors = (page: Page) =>
  page.evaluate(() => {
    const count = (selector: string) => document.querySelectorAll(selector).length;
    return {
      huds: count("[data-hud-level]"),
      players: count("[data-player]"),
      blocks: count("[data-block]"),
      coins: count("[data-coin]"),
      flags: count("[data-flag]"),
    };
  });

test("a level change and a restart after a fall leave only the actors of the new entry", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const level2Actors = {
    huds: 1,
    players: 1,
    blocks: level2.blocks.length + level2.movers.length,
    coins: level2.coins.length,
    flags: 1,
  };
  await page.goto("/");
  const level = page.locator("[data-hud-level]");
  await expect(level).toHaveText("Level 1");

  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  try {
    await expect(level).toHaveText("Level 2", { timeout: 45_000 });
    await expect.poll(() => actors(page)).toEqual(level2Actors);

    // No jump any more: the player runs into the first gap, falls, and the level restarts. Every element of the
    // first life is marked, so a new player shows the restart and a mark that stays shows an actor left behind.
    await page.keyboard.up("Space");
    await page
      .locator("[data-player], [data-block], [data-coin], [data-flag]")
      .evaluateAll((nodes) => nodes.forEach((node) => node.setAttribute("data-first-life", "")));
    await expect(page.locator("[data-player]:not([data-first-life])")).toHaveCount(1, { timeout: 30_000 });
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }
  await expect(level).toHaveText("Level 2");
  await expect.poll(() => actors(page)).toEqual(level2Actors);
  await expect(page.locator("[data-first-life]")).toHaveCount(0);
  // A physics body left behind by the first life is an engine error, not a DOM element.
  expect(errors).toEqual([]);
});

declare global {
  interface Window {
    /** Centre of the moving platform relative to the centre of the step, in its first drawn frames, in pixels. */
    moverOffsets?: { x: number; y: number }[];
    /** Draws one frame `milliseconds` after the last one. Resolves when the engine asks for the next frame. */
    drawFrame?: (milliseconds: number) => Promise<void>;
  }
}

test("a moving platform starts at its place in the level", async ({ page }) => {
  const FRAMES = 5;
  // Level 2 is the first level with a moving platform. It has one, and one step, which does not move.
  const [mover] = level2.movers;
  const step = level2.blocks.find((block) => block.kind === "step");
  if (!mover || !step) throw new Error("level 2 has no moving platform or no step");
  const place = { x: (mover.x - step.x) * PLATFORM_HEIGHT, y: (mover.y - step.y) * PLATFORM_HEIGHT };

  await page.addInitScript((frames) => {
    const offsets: { x: number; y: number }[] = [];
    window.moverOffsets = offsets;
    // Only what is drawn: at a change of level, the page holds the blocks of both levels for one picture.
    const centre = (selector: string): { x: number; y: number } | undefined => {
      const drawn = [...document.querySelectorAll(selector)].find((node) => node.checkVisibility({ visibilityProperty: true }));
      const found = drawn?.getBoundingClientRect();
      return found && { x: found.x + found.width / 2, y: found.y + found.height / 2 };
    };
    const sample = (): void => {
      const at = centre('[data-block="mover"]');
      const reference = centre('[data-block="step"]');
      if (at && reference) offsets.push({ x: at.x - reference.x, y: at.y - reference.y });
      if (offsets.length < frames) requestAnimationFrame(afterPaint);
    };
    // A timer set in an animation frame runs once that frame is painted: it reads what the player sees.
    const afterPaint = (): void => {
      setTimeout(sample, 0);
    };
    requestAnimationFrame(afterPaint);
  }, FRAMES);
  await page.goto("/");
  const level = page.locator("[data-hud-level]");
  await expect(level).toHaveText("Level 1");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  try {
    await expect(level).toHaveText("Level 2", { timeout: 45_000 });
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }
  const offsets = (): Promise<{ x: number; y: number }[]> => page.evaluate(() => window.moverOffsets ?? []);
  await expect.poll(async () => (await offsets()).length, { timeout: 15_000 }).toBe(FRAMES);

  // One metre of slack: at 2 m/s and at most 4 steps of 1/60 s per frame, 5 frames move the platform 0.7 m.
  const strays = (await offsets()).filter((at) => Math.hypot(at.x - place.x, at.y - place.y) > PLATFORM_HEIGHT);
  expect(strays).toEqual([]);
});

/**
 * Plays the game one frame of 16 ms at a time until `done`, which sees every frame. The page must have the paused clock of
 * the test: a slow machine makes the test longer, and the player still stops where the keys are released.
 */
async function playUntil(page: Page, done: () => Promise<boolean>, timeout: number): Promise<void> {
  await expect
    .poll(
      async () => {
        await page.clock.runFor(16);
        return done();
      },
      { intervals: [0], timeout },
    )
    .toBe(true);
}

const HALF_PLATFORM = 75;
const HALF_PLAYER = 25;

/** Runs to level 2, waits `late` frames once the platform is near and walks onto it. The keys are up when it returns. */
async function boardThePlatform(page: Page, late: number): Promise<() => Promise<Scan | null>> {
  test.setTimeout(120_000);
  /** Where to start a jump or a stop, from the edge of a slab, in pixels. */
  const EDGE = 30;
  // In real time, a look that comes late releases the key too late: the player runs off the slab.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");
  const onLevel = (name: string) => async (): Promise<boolean> =>
    (await page.locator("[data-hud-level]").allTextContents()).includes(name);
  await playUntil(page, onLevel("Level 1"), 15_000);

  const held = new Set<string>();
  const hold = async (key: string, down: boolean): Promise<void> => {
    if (held.has(key) === down) return;
    if (down) held.add(key);
    else held.delete(key);
    await (down ? page.keyboard.down(key) : page.keyboard.up(key));
  };
  /** The player, the platform, the step and the slabs of ground (left to right), in one read. `null` while one is not on the page. */
  const scan = (): Promise<Scan | null> =>
    page.evaluate(() => {
      const rect = (element: Element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      const player = document.querySelector("[data-player]");
      const mover = document.querySelector('[data-block="mover"]');
      const step = document.querySelector('[data-block="step"]');
      const slabs = [...document.querySelectorAll('[data-block="ground"]')].map(rect).sort((a, b) => a.x - b.x);
      return player && mover && step ? { player: rect(player), mover: rect(mover), step: rect(step), slabs } : null;
    });

  // Level 1 is run with the keys held. On level 2 the keys are driven by what is on the page: jump the first gap,
  // stop at the end of the second slab, step onto the platform when it comes back, stop on it.
  let phase = 0;
  let waited = 0;
  const drive = async (): Promise<boolean> => {
    const seen = await scan();
    if (!seen || seen.slabs.length < 3) return false;
    const { player, mover, slabs } = seen;
    const [first, second] = slabs;
    if (!first || !second) return false;
    const x = middle(player);
    const airborne = player.y + player.height < first.y - 8;
    if (phase === 0) {
      await hold("Space", false);
      await hold("ArrowRight", true);
      if (x >= first.x + first.width - EDGE) {
        await hold("Space", true);
        phase = 1;
      }
    } else if (phase === 1 && airborne) {
      await hold("Space", false);
      phase = 2;
    } else if (phase === 2 && !airborne && x > second.x + EDGE) {
      phase = 3;
    } else if (phase === 3 && x >= second.x + second.width - EDGE) {
      await hold("ArrowRight", false);
      phase = 4;
    } else if (phase === 4 && mover.x <= second.x + second.width + EDGE && waited++ >= late) {
      await hold("ArrowRight", true);
      phase = 5;
    } else if (phase === 5 && x >= mover.x + 2 * HALF_PLAYER) {
      await hold("ArrowRight", false);
      phase = 6;
    }
    // Standing on the platform: the feet at its top, the centre within it.
    return phase === 6 && Math.abs(player.y + player.height - mover.y) <= 4 && Math.abs(x - middle(mover)) < HALF_PLATFORM - HALF_PLAYER;
  };

  await hold("ArrowRight", true);
  await hold("Space", true);
  try {
    await playUntil(page, onLevel("Level 2"), 45_000);
    await playUntil(page, drive, 60_000);
  } finally {
    for (const key of held) await page.keyboard.up(key);
  }
  return scan;
}

const middle = (at: Box): number => at.x + at.width / 2;

/** Walks onto the platform of level 2 and rides it. */
async function rideThePlatform(page: Page, late: number): Promise<void> {
  // Over one second the platform moves 2 m, 100 px: a player carried with it moves at least this far from where it stood.
  const CARRIED = 40;
  const scan = await boardThePlatform(page, late);

  // The keys are up. The platform goes on: the player goes with it, and stays on it. A player left behind falls and
  // the level starts again: the page then has no player on a platform, which reads as no move.
  const offset = (seen: Scan): number => middle(seen.player) - middle(seen.step);
  const standing = await scan();
  if (!standing) throw new Error("the page has no platform");
  const from = offset(standing);
  let drift = 0;
  await playUntil(
    page,
    async () => {
      const seen = await scan();
      if (!seen) return false;
      drift = Math.max(drift, Math.abs(middle(seen.player) - middle(seen.mover)));
      return Math.abs(offset(seen) - from) > CARRIED;
    },
    10_000,
  );
  expect(drift).toBeLessThan(HALF_PLATFORM);
}

test("a moving platform carries the player that stands on it", ({ page }) => rideThePlatform(page, 0));

// Where the player meets the side of the platform depends on the frame it starts to walk. With square corners it caught there
// for about half of the first 30 frames, this one included, and fell.
test("the player does not catch on the side of a moving platform", ({ page }) => rideThePlatform(page, 5));

test("the player jumps from the moving platform it stands on", async ({ page }) => {
  const scan = await boardThePlatform(page, 0);
  const standing = await scan();
  if (!standing) throw new Error("the page has no platform");
  // One key press. The jump is 2.4 m high: 2 m is above any step or bounce.
  await page.keyboard.down("Space");
  try {
    await playUntil(
      page,
      async () => {
        const seen = await scan();
        return seen !== null && standing.player.y - seen.player.y > 2 * PLATFORM_HEIGHT;
      },
      10_000,
    );
  } finally {
    await page.keyboard.up("Space");
  }
});

type Point = { x: number; y: number };
/** The hero and the moving platforms of the level, left to right: centres, in the metres of the level data. The time is that of the page. */
type Pose = Point & { level: string; movers: Point[]; seconds: number };

/** `null` while a level loads. The first slab of every level starts at x = -8, with its centre at y = 1. */
const readPose = (page: Page): Promise<Pose | null> =>
  page.evaluate((pixels) => {
    const slab = document.querySelector('[data-block="ground"]')?.getBoundingClientRect();
    const player = document.querySelector("[data-player]")?.getBoundingClientRect();
    const level = document.querySelector("[data-hud-level]")?.textContent;
    if (!slab || !player || !level) return null;
    const metres = (at: DOMRect) => ({
      x: (at.x + at.width / 2 - slab.x) / pixels - 8,
      y: (at.y + at.height / 2 - slab.y - slab.height / 2) / pixels + 1,
    });
    const movers = [...document.querySelectorAll('[data-block="mover"]')].map((node) => metres(node.getBoundingClientRect()));
    return { level, ...metres(player), movers: movers.sort((a, b) => a.x - b.x), seconds: performance.now() / 1000 };
  }, PLATFORM_HEIGHT);

const RIGHT = "ArrowRight";
/** The lift of level 3. */
const lift = (at: Pose): Point => at.movers[1] ?? { x: Number.NaN, y: Number.NaN };

/** Holds `keys` until `done`, one frame at a time. Returns the pose of every frame. */
async function holdKeys(page: Page, keys: string[], done: (at: Pose) => boolean): Promise<Pose[]> {
  const seen: Pose[] = [];
  for (const key of keys) await page.keyboard.down(key);
  try {
    const look = async (): Promise<boolean> => {
      const at = await readPose(page);
      if (at) seen.push(at);
      return at !== null && done(at);
    };
    await playUntil(page, look, 30_000);
  } finally {
    for (const key of keys) await page.keyboard.up(key);
    await page.clock.runFor(16);
  }
  return seen;
}

/** Plays to level 3 and onto the right end of its lift. */
async function boardTheLift(page: Page): Promise<void> {
  await boardThePlatform(page, 0);
  const hold = (keys: string[], done: (at: Pose) => boolean): Promise<Pose[]> => holdKeys(page, keys, done);
  const bridge = (at: Pose): number => at.movers[0]?.x ?? Number.NaN;

  // Level 2: off the platform at the end of its trip, and to the flag.
  await hold([], (at) => bridge(at) > 32.8);
  await hold([RIGHT, "Space"], (at) => at.level === "Level 3");
  // Level 3: over the gap and the step to the end of the slab, onto the bridge, off it, onto the lift.
  await hold([RIGHT], (at) => at.x > 7.2);
  await hold([RIGHT, "Space"], (at) => at.x > 19);
  await hold([RIGHT], (at) => at.x > 21.2);
  await hold([], (at) => bridge(at) < 25.2);
  await hold([RIGHT, "Space"], (at) => at.x > bridge(at) - 0.3);
  await hold([], (at) => bridge(at) > 29.8);
  await hold([RIGHT, "Space"], (at) => at.x > 34);
  await hold([RIGHT], (at) => at.x > 40.2);
  await hold([], (at) => lift(at).y > 0.4);
  await hold([RIGHT, "Space"], (at) => at.x > lift(at).x - 0.3);
  // To the right end of the lift. The ledge starts at x = 47, its underside is at y = -2.
  await hold([RIGHT], (at) => at.x > 45.6);
}

test("a block over the head ends the jump", async ({ page }) => {
  await boardTheLift(page);
  const hold = (keys: string[], done: (at: Pose) => boolean): Promise<Pose[]> => holdKeys(page, keys, done);
  await hold([], (at) => lift(at).y < -1);
  await hold([], (at) => lift(at).y > 0.6);

  // Up under the ledge, and back over the lift on the way down.
  const up = await hold([RIGHT, "Space"], (at) => at.x > 46.6);
  const back = await hold(["ArrowLeft"], (at) => at.x < 45.4);
  const onLift = (at: Pose): boolean => Math.abs(lift(at).y - 0.75 - at.y) < 0.1;
  const down = await hold([], onLift);
  const flight = [...up, ...back, ...down];
  const top = Math.min(...flight.map((at) => at.y));
  // The hero is 1 m high: its centre stops half a metre under the ledge.
  expect(Math.abs(top - -1.5)).toBeLessThan(0.05);
  // From the block to the lift it falls with no speed at the start: height = g t² / 2, g = 30 m/s².
  const hit = flight.findIndex((at) => at.y < top + 0.03);
  const fall = flight.slice(hit);
  const [first] = fall;
  const landing = fall.find(onLift);
  if (!first || !landing) throw new Error("the hero never landed");
  expect(Math.abs(landing.seconds - first.seconds - Math.sqrt((2 * (landing.y - top)) / 30))).toBeLessThan(0.07);
});

test("the camera keeps the player on the screen", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");
  const player = page.locator("[data-player]");
  await playUntil(page, async () => (await player.count()) > 0, 15_000);
  const width = page.viewportSize()?.width ?? 0;

  // Four seconds to the right with jumps: the player goes about 24 m, 1200 px, more than half a screen from the start.
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  try {
    await page.clock.runFor(4_000);
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }
  const x = middle(await box(player));
  expect(x).toBeGreaterThan(0);
  expect(x).toBeLessThan(width);
});

/**
 * `page.clock` draws a frame every 16 ms. After this, the test owns the frames and their time. Runs in the page, as an init
 * script or in the middle of a game.
 */
function takeTheFrames(): void {
  let now = performance.now();
  let last = 0;
  const waiting = new Map<number, FrameRequestCallback>();
  performance.now = () => now;
  window.requestAnimationFrame = (callback) => {
    waiting.set(++last, callback);
    return last;
  };
  window.cancelAnimationFrame = (id) => void waiting.delete(id);
  // Not a timer: `page.clock` stops them.
  const { port1, port2 } = new MessageChannel();
  const turn = (): Promise<void> =>
    new Promise((done) => {
      port1.onmessage = () => done();
      port2.postMessage(null);
    });
  window.drawFrame = async (milliseconds) => {
    now += milliseconds;
    const callbacks = [...waiting.values()];
    waiting.clear();
    for (const callback of callbacks) callback(now);
    while (waiting.size === 0) await turn();
  };
}

/** What one frame shows, in pixels: x on the screen, and `height`, the feet of the hero over the ground. */
type Frame = { hero: number; block: number; mover: number; height: number };

/** Draws `count` frames of a screen of `rate` Hz. Returns the hero, the first slab of ground and the first moving platform after each one. */
const draw = (page: Page, count: number, rate = 120): Promise<Frame[]> =>
  page.evaluate(
    async ([frames, hertz]) => {
      const box = (selector: string): DOMRect | undefined => document.querySelector(selector)?.getBoundingClientRect();
      const seen: Frame[] = [];
      for (let frame = 0; frame < frames; frame++) {
        await window.drawFrame?.(1000 / hertz);
        const [hero, block, mover] = [box("[data-player]"), box('[data-block="ground"]'), box('[data-block="mover"]')];
        const height = (block?.top ?? Number.NaN) - (hero?.bottom ?? Number.NaN);
        seen.push({ hero: hero?.x ?? Number.NaN, block: block?.x ?? Number.NaN, mover: mover?.x ?? Number.NaN, height });
      }
      return seen;
    },
    [count, rate] as const,
  );

/** How far each value is from the one before. */
const steps = (values: number[]): number[] => values.slice(1).map((x, index) => x - (values[index] ?? Number.NaN));

/** Opens level 1 with the frames owned by the test. */
async function openByFrame(page: Page): Promise<void> {
  await page.addInitScript(takeTheFrames);
  await page.goto("/");
  await expect
    .poll(async () => (await draw(page, 1)).every((frame) => Number.isFinite(frame.hero)), { intervals: [0], timeout: 15_000 })
    .toBe(true);
}

/** Runs left on the 8 m of flat ground of level 1. Returns the frame it starts from, and a quarter of a second once the camera has its speed. */
async function runLeft(page: Page, rate = 120): Promise<{ start: Frame; steady: Frame[] }> {
  await openByFrame(page);
  await page.keyboard.down("ArrowLeft");
  try {
    const [start] = await draw(page, 1, rate);
    if (!start) throw new Error("no frame was drawn");
    // 5 m: the camera has the speed of the hero.
    await draw(page, Math.round((rate * 5) / 6), rate);
    return { start, steady: await draw(page, Math.round(rate / 4), rate) };
  } finally {
    await page.keyboard.up("ArrowLeft");
  }
}

test("the hero stays steady on the screen at 120 frames per second", async ({ page }) => {
  const { start, steady } = await runLeft(page);
  // It runs: the hero is ahead of the camera.
  expect(start.hero - (steady[0]?.hero ?? Number.NaN)).toBeGreaterThan(10);
  // From one frame to the next, the hero does not go back and forth.
  const moves = steps(steady.map((frame) => frame.hero)).map(Math.abs);
  expect(Math.max(...moves)).toBeLessThan(0.5);
});

test("a block that does not move crosses the screen by even moves at 120 frames per second", async ({ page }) => {
  const { steady } = await runLeft(page);
  // 6 m/s to the left: the block goes 300 px/s to the right, 2.5 px at each frame. Not 0, then 5.
  const moves = steps(steady.map((frame) => frame.block));
  expect(moves).toHaveLength(29);
  expect(moves.filter((move) => Math.abs(move - 2.5) > 0.5)).toEqual([]);
});

for (const rate of [75, 144]) {
  test(`the hero and the camera move by the same distance at each frame of a ${rate} Hz screen`, async ({ page }) => {
    const { steady } = await runLeft(page, rate);
    // 6 m/s. The hero goes left in the world, the camera goes with it, so the ground goes right on the screen.
    const move = (6 * PLATFORM_HEIGHT) / rate;
    const uneven = (values: number[]): number[] => steps(values).filter((step) => !(Math.abs(step - move) < move / 20));
    expect(steady.length).toBeGreaterThan(rate / 5);
    expect({
      camera: uneven(steady.map((frame) => frame.block)),
      hero: uneven(steady.map((frame) => frame.block - frame.hero)),
    }).toEqual({ camera: [], hero: [] });
  });
}

test("a jump key pressed for less than a step makes the hero jump once at 144 frames per second", async ({ page }) => {
  await openByFrame(page);
  await draw(page, 72, 144); // At rest on the ground.
  const jumps: { key: string; starts: number; high: boolean }[] = [];
  // A step is 2.4 frames: each press falls at another place between two steps.
  for (const [late, key] of ["Space", "ArrowUp", "Space", "ArrowUp", "Space"].entries()) {
    await draw(page, late, 144);
    await page.keyboard.press(key); // Down and up, with no frame between.
    const heights = (await draw(page, 144, 144)).map((frame) => frame.height);
    const starts = heights.filter((height, index) => height > 1 && !((heights[index - 1] ?? 0) > 1)).length;
    jumps.push({ key, starts, high: Math.max(...heights) > 2 * PLATFORM_HEIGHT });
  }
  expect(jumps).toEqual(["Space", "ArrowUp", "Space", "ArrowUp", "Space"].map((key) => ({ key, starts: 1, high: true })));
});

test("Enter pressed for less than a step on the end screen plays again at 144 frames per second", async ({ page }) => {
  await boardTheLift(page);
  // At the top of its trip the lift is over the ledge: a run to the right ends at the last flag.
  await holdKeys(page, [], (at) => lift(at).y < -3.1);
  await page.keyboard.down(RIGHT);
  try {
    await playUntil(page, async () => (await page.locator("[data-win]").count()) > 0, 30_000);
  } finally {
    await page.keyboard.up(RIGHT);
  }
  await page.evaluate(takeTheFrames);
  await page.clock.runFor(16); // The frame already asked for: the game asks the test for the next one.
  await draw(page, 10, 144);

  await page.keyboard.press("Enter"); // Down and up, with no frame between.
  await expect
    .poll(
      async () => {
        await draw(page, 1, 144);
        return page.locator("[data-hud-level]").allTextContents();
      },
      { intervals: [10], timeout: 10_000 },
    )
    .toEqual(["Level 1"]);
});

test("the hero does not shake against the platform that carries it at 120 frames per second", async ({ page }) => {
  await boardThePlatform(page, 0);
  // The trip goes from x = 28 to x = 33. From 29 on, half a second is far from both ends.
  await playUntil(page, async () => ((await readPose(page))?.movers[0]?.x ?? Number.NaN) > 29, 10_000);
  await page.evaluate(takeTheFrames);
  await page.clock.runFor(16); // The frame already asked for: the game asks the test for the next one.
  await draw(page, 30);
  const seen = await draw(page, 30);

  // It rides: the platform goes 2 m/s, 25 px in 30 frames.
  const travelled = (at: Frame | undefined): number => (at ? at.mover - at.block : Number.NaN);
  expect(travelled(seen.at(-1)) - travelled(seen[0])).toBeGreaterThan(20);
  const offsets = seen.map((frame) => frame.hero - frame.mover);
  expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThan(0.5);
});

test("a jump goes up 2.4 m and comes down 0.8 s later", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");
  const player = page.locator("[data-player]");
  await playUntil(page, async () => (await player.count()) > 0, 15_000);
  await page.clock.runFor(500); // At rest on the ground.
  // Against the ground and not on the screen: the camera may move.
  const ground = page.locator('[data-block="ground"]');
  const feet = async (): Promise<number> => (await box(ground)).y - (await box(player)).y - HALF_PLAYER * 2;

  await page.keyboard.down("Space");
  const heights: number[] = [];
  for (let frame = 0; frame < 70; frame++) {
    await page.clock.runFor(16);
    const height = await feet();
    if (height > PLATFORM_HEIGHT) await page.keyboard.up("Space");
    heights.push(height);
  }
  // JUMP² / 2g = 2.4 m, 2 JUMP / g = 0.8 s: a tolerance of 4 cm, and of 3 frames.
  expect(Math.abs(Math.max(...heights) - 2.4 * PLATFORM_HEIGHT)).toBeLessThan(2);
  expect(Math.abs(heights.filter((height) => height > 1).length - 50)).toBeLessThanOrEqual(3);
  expect(Math.abs(heights.at(-1) ?? Number.NaN)).toBeLessThan(1);
});

test("a restart after a fall gives back the coins the level started with", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const level = page.locator("[data-hud-level]");
  const coins = page.locator("[data-hud-coins]");
  const count = async (): Promise<number> => Number(((await coins.first().textContent()) ?? "").replace("Coins ", ""));
  await expect(level).toHaveText("Level 1");

  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  try {
    await expect(level).toHaveText("Level 2", { timeout: 45_000 });
    const started = await count();
    expect(started).toBeGreaterThan(0);
    // Level 2 picks up a coin before its first gap: the count goes above the one the level started with.
    await expect.poll(count, { intervals: [50], timeout: 15_000 }).toBeGreaterThan(started);
    // No jump any more: the player runs into the first gap, falls, and the level restarts.
    await page.keyboard.up("Space");
    await page.locator("[data-player]").evaluateAll((nodes) => nodes.forEach((node) => node.setAttribute("data-first-life", "")));
    await expect(page.locator("[data-player]:not([data-first-life])")).toHaveCount(1, { timeout: 30_000 });
    await expect(level).toHaveText("Level 2");
    expect(await count()).toBe(started);
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
  }
});
