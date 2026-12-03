import { expect, test, type Page } from "@playwright/test";

/** Opens the game and presses Enter on the title scene: the game scene shows score 0 and lives 3. */
async function startGame(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-scene=title]")).toBeVisible();
  // Held, not `press`: a key that goes down and up between two frames is never seen by the input plugin.
  // The game over screen ignores the confirm button for a short while: press again until it is taken.
  await expect(async () => {
    await page.keyboard.down("Enter");
    try {
      await expect(page.locator("[data-scene=game]")).toBeVisible({ timeout: 500 });
    } finally {
      await page.keyboard.up("Enter");
    }
  }).toPass({ timeout: 10_000 });
  await expect(page.locator("[data-hud-score]")).toHaveText("0");
  await expect(page.locator("[data-hud-lives]")).toHaveText("3");
}

test("shooting an enemy raises the HUD score", async ({ page }) => {
  await startGame(page);
  const score = page.locator("[data-hud-score]");

  // The ship starts in the column of the first enemies: holding fire is enough to hit one.
  await page.keyboard.down("Space");
  try {
    await expect.poll(async () => Number(await score.textContent()), { timeout: 30_000 }).toBeGreaterThan(0);
  } finally {
    await page.keyboard.up("Space");
  }
});

test("losing all lives shows the game over scene", async ({ page }) => {
  await startGame(page);

  // No input: the enemies of the first wave fly into the idle ship, one per second.
  await expect(page.locator("[data-hud-lives]")).toHaveText("2", { timeout: 30_000 });
  await expect(page.locator("[data-scene=gameover]")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[data-gameover-result=lost]")).toBeVisible();
});

test("the gamepad stick moves the ship and button A fires", async ({ page }) => {
  // A browser API stub (a connected pad that the test drives), not an engine hook: the game reads it like a real pad.
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: "test pad", index: 0, connected: true, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0], buttons };
    Object.assign(window, { testPad: pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
  const setPad = (axisX: number, buttonA: boolean) =>
    page.evaluate(
      ([x, a]) => {
        const pad = (window as unknown as { testPad: { axes: number[]; buttons: { pressed: boolean; value: number }[] } }).testPad;
        pad.axes[0] = x;
        pad.buttons[0] = { pressed: a, value: a ? 1 : 0 };
      },
      [axisX, buttonA] as const,
    );

  await page.goto("/");
  await expect(page.locator("[data-scene=title]")).toBeVisible();
  await setPad(0, true); // button A starts the game
  try {
    await expect(page.locator("[data-scene=game]")).toBeVisible();
    const ship = page.locator("[data-ship]");
    const x = async () => (await ship.boundingBox())?.x ?? Number.NaN;
    const before = await x();
    expect(before).not.toBeNaN();

    await setPad(1, true); // stick right, button A held: the ship moves right and fires
    await expect.poll(x).toBeGreaterThan(before + 50);
    await expect(page.locator("[data-bullet]").first()).toBeVisible();
  } finally {
    await setPad(0, false);
  }
});

test("restarting after the game over resets the score and the lives", async ({ page }) => {
  await startGame(page);
  await expect(page.locator("[data-scene=gameover]")).toBeVisible({ timeout: 30_000 });

  // The game over screen ignores the confirm button for a short while: press again until it is taken.
  await expect(async () => {
    await page.keyboard.down("Enter");
    try {
      await expect(page.locator("[data-scene=game]")).toBeVisible({ timeout: 500 });
    } finally {
      await page.keyboard.up("Enter");
    }
  }).toPass({ timeout: 10_000 });
  await expect(page.locator("[data-hud-score]")).toHaveText("0");
  await expect(page.locator("[data-hud-lives]")).toHaveText("3");
});
