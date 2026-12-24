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
    const centre = (selector: string): { x: number; y: number } | undefined => {
      const found = document.querySelector(selector)?.getBoundingClientRect();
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

/** Runs to level 2, waits `late` frames once the platform is near, walks onto it and rides it. */
async function rideThePlatform(page: Page, late: number): Promise<void> {
  test.setTimeout(120_000);
  const HALF_PLATFORM = 75;
  const HALF_PLAYER = 25;
  // Over one second the platform moves 2 m, 100 px: a player carried with it moves at least this far from where it stood.
  const CARRIED = 40;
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
  const middle = (at: Box): number => at.x + at.width / 2;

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
