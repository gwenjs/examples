import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { CELL } from "../src/board";
import { type Cell, LEVELS, parseLevel } from "../src/levels";

/** Resolves after two animation frames: the game loop has run at least one frame since the last input. */
async function nextFrames(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

/**
 * Holds `key` down until `effect` is observed, then releases it.
 * The game reads `isJustPressed` once per frame: a key that goes down and up inside one frame is lost,
 * and so is a press that follows a release in the same frame. Hence the wait on `nextFrames` after the release.
 */
async function hold(page: Page, key: string, effect: () => Promise<void>): Promise<void> {
  await page.keyboard.down(key);
  try {
    await effect();
  } finally {
    await page.keyboard.up(key);
  }
  await nextFrames(page);
}

/** Resolves after `count` more pairs of animation frames: the time a navigation needs to swap a scene. */
async function frames(page: Page, count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) await nextFrames(page);
}

/**
 * Holds one finger on (`x`, `y`) until `effect` is observed, then lifts it, then waits two animation frames.
 * The game reads a touch point on the frame after the touch starts and `@gwenjs/input` deletes an ended point
 * before the systems run: a finger that goes down and up inside one frame is never seen, which is why
 * `page.touchscreen.tap()` cannot be used here.
 */
async function holdFinger(
  page: Page,
  cdp: CDPSession,
  finger: { id: number; x: number; y: number },
  effect: () => Promise<void>,
): Promise<void> {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
  try {
    await effect();
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await nextFrames(page);
}

declare global {
  interface Window {
    /** Draws one frame `milliseconds` after the last one. Resolves when the engine asks for the next frame. */
    drawFrame?: (milliseconds: number) => Promise<void>;
  }
}

/** Runs in the page before the game: the test owns the frames and their time. */
function takeTheFrames(): void {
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
}

/** Draws `count` frames of a 144 Hz screen. */
const draw = (page: Page, count: number): Promise<void> =>
  page.evaluate(async (frames) => {
    for (let frame = 0; frame < frames; frame += 1) await window.drawFrame?.(1000 / 144);
  }, count);

/** The DOM x and width of an element, as the player sees it. */
async function rect(locator: Locator): Promise<{ x: number; width: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("element has no box");
  return { x: box.x, width: box.width };
}

/** The rect of an element once the renderer has put it on its cell: a slot starts at x = 0 for one frame. */
async function laidOut(locator: Locator): Promise<{ x: number; width: number }> {
  await expect.poll(async () => (await rect(locator)).x).toBeGreaterThan(0);
  return rect(locator);
}

test("a move pushes a box one cell and the counter shows 1", async ({ page }) => {
  await page.goto("/");
  const box = page.locator("[data-box]");
  const moves = page.locator("[data-moves]");
  await expect(box).toHaveCount(1);
  await expect(moves).toHaveText("0");
  const before = await laidOut(box);

  await hold(page, "ArrowRight", () => expect(moves).toHaveText("1"));

  await expect.poll(async () => (await rect(box)).x).toBeCloseTo(before.x + before.width, 0);
  await expect(moves).toHaveText("1");
});

test("solving level 1 loads level 2", async ({ page }) => {
  await page.goto("/");
  const level = page.locator("[data-level]");
  const moves = page.locator("[data-moves]");
  await expect(level).toHaveAttribute("data-level", "1");
  await expect(page.locator("[data-box]")).toHaveCount(1);

  // First push: the box is one cell short of the target, the level is not solved yet.
  await hold(page, "ArrowRight", () => expect(moves).toHaveText("1"));
  // A navigation needs a few frames to swap a scene. Read the DOM once after them: a retrying `expect` would pass
  // on the old scene if the swap had not happened yet. A premature solve would show level 2 (2 boxes, 0 moves).
  await frames(page, 5);
  expect(await level.getAttribute("data-level")).toBe("1");
  expect(await page.locator("[data-box]").count()).toBe(1);
  expect(await moves.textContent()).toBe("1");

  // Second push: the box reaches the target, level 2 loads.
  await hold(page, "ArrowRight", () => expect(level).toHaveAttribute("data-level", "2"));

  await expect(level).toHaveAttribute("data-level", "2");
  await expect(page.locator("[data-box]")).toHaveCount(2);
});

/**
 * Plays `keys` one by one. Each key is held until the move counter shows the next value; the last one,
 * which solves the level, is held until `solved` passes instead (the counter leaves with the scene).
 */
async function play(page: Page, keys: readonly string[], solved: () => Promise<void>): Promise<void> {
  const moves = page.locator("[data-moves]");
  for (const [index, key] of keys.entries()) {
    const last = index === keys.length - 1;
    await hold(page, key, () => (last ? solved() : expect(moves).toHaveText(String(index + 1))));
  }
}

const UP = "ArrowUp";
const DOWN = "ArrowDown";
const LEFT = "ArrowLeft";
const RIGHT = "ArrowRight";

test("the moves of the last level reach the done screen", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const level = page.locator("[data-level]");
  await expect(level).toHaveAttribute("data-level", "1");
  await expect(page.locator("[data-box]")).toHaveCount(1);
  await play(page, [RIGHT, RIGHT], () => expect(level).toHaveAttribute("data-level", "2"));

  await expect(page.locator("[data-box]")).toHaveCount(2);
  await expect(page.locator("[data-moves]")).toHaveText("0");
  // prettier-ignore
  await play(page, [RIGHT, UP, LEFT, UP, RIGHT, RIGHT, DOWN, DOWN, LEFT, LEFT, LEFT, UP, RIGHT, UP, LEFT], () =>
    expect(level).toHaveAttribute("data-level", "3"));

  await expect(page.locator("[data-box]")).toHaveCount(3);
  await expect(page.locator("[data-moves]")).toHaveText("0");
  // 28 moves: the done screen gets them only through the params of the navigation.
  // prettier-ignore
  const level3 = [
    UP, UP, RIGHT, DOWN, RIGHT, UP,
    LEFT, LEFT, DOWN, DOWN, LEFT, DOWN, LEFT, LEFT, UP, UP, RIGHT, UP, RIGHT, UP, LEFT,
    DOWN, DOWN, DOWN, LEFT, DOWN, RIGHT, RIGHT,
  ];
  await play(page, level3, () => expect(page.locator("[data-done]")).toBeVisible());

  await expect(page.locator("[data-done]")).toContainText(`Last level solved in ${level3.length} moves.`);
  expect(level3.length).toBe(28);
});

test("undo puts the box back", async ({ page }) => {
  await page.goto("/");
  const box = page.locator("[data-box]");
  const moves = page.locator("[data-moves]");
  await expect(box).toHaveCount(1);
  const before = await laidOut(box);

  await hold(page, "ArrowRight", () => expect(moves).toHaveText("1"));
  await expect.poll(async () => (await rect(box)).x).not.toBeCloseTo(before.x, 0);

  // A real mouse click on the undo button: the game reads the mouse through @gwenjs/input.
  const undo = page.locator("[data-undo]");
  await expect(undo).toBeVisible();
  const target = await undo.boundingBox();
  if (!target) throw new Error("undo button has no box");
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await page.mouse.down();
  try {
    await expect(moves).toHaveText("0");
  } finally {
    await page.mouse.up();
  }

  await expect.poll(async () => (await rect(box)).x).toBeCloseTo(before.x, 0);
  await expect(moves).toHaveText("0");
});

// A real touch, held until its effect shows: the game sees a finger on the frame after it lands.
test.describe("touch input", () => {
  test.use({ hasTouch: true });

  test("a touch tap beside the keeper steps toward it", async ({ page }) => {
    await page.goto("/");
    const keeper = page.locator("[data-player]");
    const moves = page.locator("[data-moves]");
    const undo = page.locator("[data-undo]");
    await expect(moves).toHaveText("0");
    const before = await laidOut(keeper);
    const keeperBox = await keeper.boundingBox();
    const undoBox = await undo.boundingBox();
    if (!keeperBox || !undoBox) throw new Error("keeper or undo button has no box");

    const cdp = await page.context().newCDPSession(page);
    try {
      // A finger two cells to the right of the keeper, on the same row: one step right (it pushes the box).
      const beside = {
        id: 1,
        x: keeperBox.x + keeperBox.width / 2 + 2 * before.width,
        y: keeperBox.y + keeperBox.height / 2,
      };
      await holdFinger(page, cdp, beside, () => expect(moves).toHaveText("1"));
      await expect.poll(async () => (await rect(keeper)).x).toBeCloseTo(before.x + before.width, 0);

      // A finger on the Undo button: the step is taken back.
      const onUndo = { id: 2, x: undoBox.x + undoBox.width / 2, y: undoBox.y + undoBox.height / 2 };
      await holdFinger(page, cdp, onUndo, () => expect(moves).toHaveText("0"));
      await expect.poll(async () => (await rect(keeper)).x).toBeCloseTo(before.x, 0);
    } finally {
      await cdp.detach();
    }
  });

  test("a tap shorter than a step moves the keeper once at 144 frames per second", async ({ page }) => {
    await page.addInitScript(takeTheFrames);
    await page.goto("/");
    const moves = page.locator("[data-moves]");
    await expect
      .poll(
        async () => {
          await draw(page, 1);
          return moves.allTextContents();
        },
        { intervals: [10], timeout: 15_000 },
      )
      .toEqual(["0"]);
    await draw(page, 10);

    const middle = async (selector: string): Promise<{ x: number; y: number }> => {
      const box = await page.locator(selector).boundingBox();
      if (!box) throw new Error(`${selector} has no box`);
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const seen: (string | null)[] = [];
    // A step is 2.4 frames: each tap falls at another place between two steps.
    for (let round = 0; round < 3; round += 1) {
      const keeper = await middle("[data-player]");
      await page.touchscreen.tap(keeper.x + 2 * CELL, keeper.y); // Down and up, with no frame between.
      await draw(page, 10);
      seen.push(await moves.textContent());
      const undo = await middle("[data-undo]");
      await page.touchscreen.tap(undo.x, undo.y);
      await draw(page, 10);
      seen.push(await moves.textContent());
    }
    expect(seen).toEqual(["1", "0", "1", "0", "1", "0"]);
  });
});

test("every wall, target, box and the keeper is drawn on its cell", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-box]")).toHaveCount(1);
  // From the second frame on, the slots follow the transforms: a missing start pose shows from there.
  await frames(page, 5);

  const drawn = await page.evaluate((cell) => {
    const cells = (selector: string) =>
      [...document.querySelectorAll(selector)].map((node) => {
        const { left, top } = node.getBoundingClientRect();
        return [(left - window.innerWidth / 2) / cell, (top - window.innerHeight / 2) / cell];
      });
    return { walls: cells("[data-wall]"), targets: cells("[data-target]"), boxes: cells("[data-box]"), player: cells("[data-player]") };
  }, CELL);

  // The room is centred on the viewport, its half size rounded to a pixel.
  const level = parseLevel(LEVELS[0] ?? []);
  const place = ({ col, row }: Cell) => [
    col - Math.round((level.cols * CELL) / 2) / CELL,
    row - Math.round((level.rows * CELL) / 2) / CELL,
  ];
  expect(level.walls).toHaveLength(18);
  expect(drawn).toEqual({
    walls: level.walls.map(place),
    targets: level.targets.map(place),
    boxes: level.boxes.map(place),
    player: [place(level.player)],
  });
});
