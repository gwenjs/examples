import { expect, test, type Locator, type Page } from "@playwright/test";
import { level2 } from "../src/levels/data";

/** Pixels per metre of the game: the platform of level 1 is one metre high. */
const PLATFORM_HEIGHT = 50;
/** Slack for the sub-pixel rounding of the DOM boxes. */
const TOLERANCE = 4;
/** The player is over the step when its centre is at least this far past the near edge, in pixels. */
const EDGE = 30;

type Box = { x: number; y: number; width: number; height: number };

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
