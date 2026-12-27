import { expect, type Locator, type Page, test } from "@playwright/test";
import { ENEMY_BASE, PLAYER_BASE, VIEW, WORLD } from "../src/state";

/** Credits shown at load (see README). */
const START_CREDITS = 100;

type Point = { x: number; y: number };

const centre = async (locator: Locator): Promise<Point> => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("element has no bounding box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Waits for `count` animation frames: a frame count, not a wall-clock sleep. */
const frames = (page: Page, count: number) =>
  page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        const tick = (left: number) => (left <= 0 ? resolve() : requestAnimationFrame(() => tick(left - 1)));
        tick(n);
      }),
    count,
  );

const credits = (page: Page) => async () =>
  Number((await page.locator("[data-rts-credits]").textContent()) ?? Number.NaN);

const playerUnits = (page: Page, kind: "harvester" | "fighter") =>
  page.locator(`[data-rts-unit="${kind}"][data-rts-team="player"]`);

/** Drags a box with the real mouse between two client points. */
const dragBox = async (page: Page, from: Point, to: Point) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
};

test("a harvester ordered to the field brings credits back", async ({ page }) => {
  await page.goto("/");
  const hud = page.locator("[data-rts-credits]");
  await expect(hud).toBeVisible();
  expect(await credits(page)()).toBe(START_CREDITS);

  const harvester = await centre(playerUnits(page, "harvester").first());
  await page.mouse.click(harvester.x, harvester.y);
  await expect(page.locator("[data-rts-selected-count]")).toHaveText("1");

  const field = await centre(page.locator("[data-rts-field]"));
  await page.mouse.click(field.x, field.y, { button: "right" });

  await expect.poll(credits(page), { timeout: 30_000 }).toBeGreaterThan(START_CREDITS);
});

test("box selection then right-click moves the selected units", async ({ page }) => {
  await page.goto("/");
  await expect(playerUnits(page, "harvester")).toHaveCount(3);
  await expect(playerUnits(page, "fighter")).toHaveCount(2);

  const harvesters = await playerUnits(page, "harvester").all();
  const fighters = await playerUnits(page, "fighter").all();
  const before = await Promise.all(harvesters.map(centre));
  const fightersBefore = await Promise.all(fighters.map(centre));

  // A box that holds the three harvesters and none of the fighters.
  const left = Math.min(...before.map((p) => p.x)) - 30;
  const right = Math.max(...before.map((p) => p.x)) + 30;
  const top = Math.min(...before.map((p) => p.y)) - 30;
  const bottom = Math.max(...before.map((p) => p.y)) + 30;
  for (const f of fightersBefore) {
    expect(f.x > left && f.x < right && f.y > top && f.y < bottom).toBe(false);
  }

  const selectionBox = page.locator("[data-rts-selection-box]");
  await expect(selectionBox).toBeHidden();
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + 20, top + 20);
  await expect(selectionBox).toBeVisible();
  const small = (await selectionBox.boundingBox())?.width ?? 0;
  await page.mouse.move(right, bottom, { steps: 8 });
  await expect.poll(async () => (await selectionBox.boundingBox())?.width ?? 0).toBeGreaterThan(small);
  await page.mouse.up();
  await expect(selectionBox).toBeHidden();

  await expect(page.locator("[data-rts-selected-count]")).toHaveText("3");
  await expect(page.locator("[data-rts-selected]")).toHaveCount(3);

  // Right-click on empty ground, away from the units.
  const target = { x: right + 250, y: bottom + 80 };
  await page.mouse.click(target.x, target.y, { button: "right" });

  await expect
    .poll(async () => {
      const after = await Promise.all(harvesters.map(centre));
      return after.every((p, i) => Math.hypot(p.x - before[i]!.x, p.y - before[i]!.y) > 20);
    })
    .toBe(true);
  // The unselected units did not move.
  const fightersAfter = await Promise.all(fighters.map(centre));
  expect(fightersAfter).toEqual(fightersBefore);
});

test("a box over empty ground selects nothing", async ({ page }) => {
  await page.goto("/");
  await expect(playerUnits(page, "harvester")).toHaveCount(3);

  const units = await page.locator("[data-rts-unit][data-rts-team='player']").all();
  const before = await Promise.all(units.map(centre));

  // Empty ground: the bottom-right corner of the screen, far from every start unit.
  await dragBox(page, { x: 1100, y: 560 }, { x: 1240, y: 700 });
  await expect(page.locator("[data-rts-selected-count]")).toHaveText("0");
  await expect(page.locator("[data-rts-selected]")).toHaveCount(0);

  await page.mouse.click(700, 500, { button: "right" });
  await frames(page, 40);
  expect(await Promise.all(units.map(centre))).toEqual(before);
});

/** Left edge of the field as drawn on screen: it holds the camera pan, the zoom and nothing else. */
const fieldBox = (page: Page) => async () => (await page.locator("[data-rts-field]").boundingBox()) ?? undefined;
const fieldX = (page: Page) => async () => (await fieldBox(page)())?.x ?? Number.NaN;
const fieldWidth = (page: Page) => async () => (await fieldBox(page)())?.width ?? Number.NaN;

/** The field is drawn at its start place and size: 700 - 70 = 630 px from the left, 140 px wide (README). */
const waitForStartView = async (page: Page) => {
  await page.goto("/");
  await expect.poll(fieldX(page)).toBeCloseTo(630, 0);
  await expect.poll(fieldWidth(page)).toBeCloseTo(140, 0);
};

test("holding a pan key moves the view", async ({ page }) => {
  await waitForStartView(page);
  const x = fieldX(page);
  const before = await x();

  // No key held: the view stays put.
  await frames(page, 30);
  expect(await x()).toBe(before);

  // Pan right: the world slides left under the screen.
  await page.keyboard.down("d");
  try {
    await expect.poll(x).toBeLessThan(before - 100);
  } finally {
    await page.keyboard.up("d");
  }

  // Key released: the view stops.
  await frames(page, 10);
  const stopped = await x();
  await frames(page, 30);
  expect(await x()).toBe(stopped);
});

test("the wheel zooms the view", async ({ page }) => {
  await waitForStartView(page);
  const width = fieldWidth(page);
  await page.mouse.move(640, 360);

  // Wheel up zooms in: the field is drawn bigger.
  await page.mouse.wheel(0, -120);
  await expect.poll(width).toBeGreaterThan(150);
  const zoomedIn = await width();

  // Wheel down zooms out: smaller than the start size, and the zoom stays put once the wheel stops.
  await page.mouse.wheel(0, 120);
  await page.mouse.wheel(0, 120);
  await expect.poll(width).toBeLessThan(130);
  await frames(page, 10);
  const zoomedOut = await width();
  expect(zoomedOut).toBeLessThan(zoomedIn);
  await frames(page, 30);
  expect(await width()).toBe(zoomedOut);
});

test("an order lands under the cursor after a pan and a zoom", async ({ page }) => {
  await waitForStartView(page);
  await expect(playerUnits(page, "harvester")).toHaveCount(3);
  await page.mouse.move(640, 360);

  // Zoom out, then pan down: the screen to world conversion must follow both.
  await page.mouse.wheel(0, 120);
  await page.mouse.wheel(0, 120);
  await expect.poll(fieldWidth(page)).toBeLessThan(130);
  const top = async () => (await fieldBox(page)())?.y ?? Number.NaN;
  const topBefore = await top();
  await page.keyboard.down("s");
  try {
    await expect.poll(top).toBeLessThan(topBefore - 60);
  } finally {
    await page.keyboard.up("s");
  }
  await frames(page, 10);

  const harvester = playerUnits(page, "harvester").first();
  const start = await centre(harvester);
  await page.mouse.click(start.x, start.y);
  await expect(page.locator("[data-rts-selected-count]")).toHaveText("1");

  // The first selected unit stops 45 world px left of the clicked point (SPREAD in SelectionSystem).
  const scale = ((await page.locator("[data-rts-ground]").boundingBox())?.width ?? Number.NaN) / 3000;
  // Far from the screen centre, so a zoom the order ignores would put the unit far off.
  const target = { x: 300, y: 420 };
  await page.mouse.click(target.x, target.y, { button: "right" });
  await expect
    .poll(async () => {
      const at = await centre(harvester);
      return Math.hypot(at.x - (target.x - 45 * scale), at.y - target.y);
    }, { timeout: 20_000 })
    .toBeLessThan(6);
});

/** One wheel notch up (zoom in) or down (zoom out), then a few frames so the camera has applied it. */
const notch = async (page: Page, direction: "in" | "out") => {
  await page.mouse.wheel(0, direction === "in" ? -120 : 120);
  await frames(page, 4);
};
const fieldCentre = (page: Page) => async () => centre(page.locator("[data-rts-field]"));

test("one wheel notch up scales the world by 1.15 around the view centre", async ({ page }) => {
  await waitForStartView(page);
  await page.mouse.move(640, 360);
  await notch(page, "in");
  // 140 px * 1.15; the field centre (700, 300) moves away from the view centre (640, 360) by the same factor.
  await expect.poll(fieldWidth(page)).toBeCloseTo(161, 0);
  const at = await fieldCentre(page)();
  expect(at.x).toBeCloseTo(640 + (700 - 640) * 1.15, 0);
  expect(at.y).toBeCloseTo(360 + (300 - 360) * 1.15, 0);
});

test("two wheel notches in one frame zoom twice", async ({ page }) => {
  await waitForStartView(page);
  // Both in one task of the page: no frame can come between them, as on a machine that draws few frames.
  await page.evaluate(() => {
    for (let i = 0; i < 2; i += 1) window.dispatchEvent(new WheelEvent("wheel", { deltaY: 120 }));
  });
  // 140 px / 1.15 / 1.15. One notch alone gives 122 px.
  await expect.poll(fieldWidth(page)).toBeCloseTo(105.9, 0);
});

test("the wheel stops at the maximum zoom, 2", async ({ page }) => {
  await waitForStartView(page);
  await page.mouse.move(640, 360);
  for (let i = 0; i < 6; i += 1) await notch(page, "in");
  await expect.poll(fieldWidth(page)).toBeCloseTo(280, 0);
  await notch(page, "in");
  expect(await fieldWidth(page)()).toBeCloseTo(280, 0);
});

test("the wheel stops at the minimum zoom, 0.5", async ({ page }) => {
  await waitForStartView(page);
  await page.mouse.move(640, 360);
  for (let i = 0; i < 6; i += 1) await notch(page, "out");
  await expect.poll(fieldWidth(page)).toBeCloseTo(70, 0);
  await notch(page, "out");
  expect(await fieldWidth(page)()).toBeCloseTo(70, 0);
});

test("an order lands under the cursor after a zoom in", async ({ page }) => {
  await waitForStartView(page);
  await expect(playerUnits(page, "harvester")).toHaveCount(3);
  await page.mouse.move(640, 360);
  await notch(page, "in");

  const harvester = playerUnits(page, "harvester").first();
  const start = await centre(harvester);
  await page.mouse.click(start.x, start.y);
  await expect(page.locator("[data-rts-selected-count]")).toHaveText("1");

  // The first selected unit stops 45 world px left of the clicked point, drawn 45 * scale screen px left of it.
  const scale = ((await page.locator("[data-rts-ground]").boundingBox())?.width ?? Number.NaN) / 3000;
  const target = { x: 300, y: 420 };
  await page.mouse.click(target.x, target.y, { button: "right" });
  await expect
    .poll(async () => {
      const at = await centre(harvester);
      return Math.hypot(at.x - (target.x - 45 * scale), at.y - target.y);
    }, { timeout: 20_000 })
    .toBeLessThan(6);
});

test("both bases are drawn at their place in the world", async ({ page }) => {
  await waitForStartView(page);
  await frames(page, 5);
  // The start view shows the world from (0, 0) at zoom 1: a client point is a world point.
  expect(await centre(page.locator("[data-rts-base='player']"))).toEqual(PLAYER_BASE);
  expect(await centre(page.locator("[data-rts-base='enemy']"))).toEqual(ENEMY_BASE);
});

declare global {
  interface Window {
    /** Draws one frame `milliseconds` after the last one. Resolves when the engine asks for the next frame. */
    drawFrame?: (milliseconds: number) => Promise<void>;
  }
}

/** Opens the game with the frames and their time owned by the test. */
const openFrameByFrame = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    let now = 0;
    let last = 0;
    const waiting = new Map<number, FrameRequestCallback>();
    performance.now = () => now;
    window.requestAnimationFrame = (callback) => {
      waiting.set(++last, callback);
      return last;
    };
    window.cancelAnimationFrame = (id) => void waiting.delete(id);
    window.drawFrame = async (milliseconds) => {
      now += milliseconds;
      const callbacks = [...waiting.values()];
      waiting.clear();
      for (const callback of callbacks) callback(now);
      while (waiting.size === 0) await new Promise((done) => setTimeout(done, 0));
    };
  });
  await page.goto("/");
  // The start view: the world is drawn before the camera has its place.
  await expect.poll(async () => (await draw(page, 1))[0], { intervals: [0], timeout: 15_000 }).toEqual({ x: 0, y: 0, scale: 1 });
};

/** Where one frame draws the top left corner of the world on the screen, and its scale. */
type View = Point & { scale: number };

/** Turns the wheel by `notches`, down is positive, then draws `count` frames of a screen of `rate` Hz. */
const draw = (page: Page, count: number, notches = 0, rate = 120): Promise<View[]> =>
  page.evaluate(
    async ({ count, notches, width, rate }) => {
      // One event is one notch, whatever its size.
      for (let i = 0; i < Math.abs(notches); i += 1) window.dispatchEvent(new WheelEvent("wheel", { deltaY: 120 * Math.sign(notches) }));
      const seen: { x: number; y: number; scale: number }[] = [];
      for (let frame = 0; frame < count; frame += 1) {
        await window.drawFrame?.(1000 / rate);
        const at = document.querySelector("[data-rts-ground]")?.getBoundingClientRect();
        seen.push({ x: at?.x ?? Number.NaN, y: at?.y ?? Number.NaN, scale: (at?.width ?? Number.NaN) / width });
      }
      return seen;
    },
    { count, notches, width: WORLD.w, rate },
  );

for (const rate of [75, 120, 144]) {
  test(`a zoom out in a corner of the world keeps its edges on the edges of the screen at ${rate} frames per second`, async ({ page }) => {
    await openFrameByFrame(page);
    // The start view is the top left corner of the world: the clamp moves the camera in the step that zooms out.
    // The frames between two steps show a zoom between the two: they must hold the edges too.
    const seen = await draw(page, 12, 1, rate);

    expect(seen.at(-1)?.scale).toBeCloseTo(1 / 1.15, 3);
    expect(seen.filter((at) => !(Math.hypot(at.x, at.y) <= 0.5))).toEqual([]);
  });
}

test("a zoom away from the edges keeps the centre of the screen still at 120 frames per second", async ({ page }) => {
  await openFrameByFrame(page);
  await page.keyboard.down("d");
  await page.keyboard.down("s");
  try {
    await draw(page, 120);
  } finally {
    await page.keyboard.up("d");
    await page.keyboard.up("s");
  }
  const before = (await draw(page, 10)).at(-1);
  if (!before) throw new Error("no frame was drawn");
  // More than half a view from the corner: no clamp, even zoomed out.
  expect(Math.max(before.x, before.y)).toBeLessThan(-400);
  const centreOfView = { x: VIEW.w / 2, y: VIEW.h / 2 };
  /** The place of the world that was at the centre, in pixels from the centre now. */
  const offset = (at: View): number =>
    Math.hypot(
      at.x + ((centreOfView.x - before.x) / before.scale) * at.scale - centreOfView.x,
      at.y + ((centreOfView.y - before.y) / before.scale) * at.scale - centreOfView.y,
    );

  const out = await draw(page, 12, 1);
  expect(out.at(-1)?.scale).toBeCloseTo(1 / 1.15, 3);
  const back = await draw(page, 12, -2);
  expect(back.at(-1)?.scale).toBeCloseTo(1.15, 3);
  expect([...out, ...back].filter((at) => !(offset(at) <= 0.5))).toEqual([]);
});
