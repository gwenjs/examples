import { expect, test, type Page } from "@playwright/test";

// Headless WebGL (SwiftShader) is slow on CI: every wait is generous, and it is a condition, never a sleep.
const SLOW = 90_000;
test.setTimeout(150_000);

/** The live fragment count, as the HUD shows it. */
async function fragmentCount(page: Page): Promise<number> {
  return Number(await page.locator("[data-fragments]").textContent());
}

/** The live block count, as the HUD shows it. */
async function blockCount(page: Page): Promise<number> {
  return Number(await page.locator("[data-blocks]").textContent());
}

/** Opens the game and waits for the scene: the canvas is drawn and the HUD shows a count. Returns that start count. */
async function open(page: Page): Promise<number> {
  await page.goto("/");
  await expect(page.locator('canvas[data-gwen-layer="renderer:three:world"]')).toBeVisible({ timeout: SLOW });
  await expect(page.locator("[data-sandbox-hud]")).toBeVisible({ timeout: SLOW });
  const start = await fragmentCount(page);
  expect(Number.isInteger(start)).toBe(true);
  return start;
}

/** A real mouse click on the middle of the page: the ball flies straight at the middle of the wall. */
async function throwAtCentre(page: Page): Promise<void> {
  const size = page.viewportSize();
  if (!size) throw new Error("the page has no viewport");
  await page.mouse.click(size.width / 2, size.height / 2);
}

test("throws a ball and a block breaks", async ({ page }) => {
  const start = await open(page);

  await throwAtCentre(page);

  await expect.poll(() => fragmentCount(page), { timeout: SLOW }).toBeGreaterThan(start);
});

test("reset restores the wall", async ({ page }) => {
  const start = await open(page);
  // The wall spawns one frame after the HUD: wait for it, then take its size as the start value.
  await expect.poll(() => blockCount(page), { timeout: SLOW }).toBeGreaterThan(0);
  const startBlocks = await blockCount(page);
  await throwAtCentre(page);
  await expect.poll(() => fragmentCount(page), { timeout: SLOW }).toBeGreaterThan(start);
  await expect.poll(() => blockCount(page), { timeout: SLOW }).toBeLessThan(startBlocks);

  await page.locator("[data-reset]").click();

  // The fragments are gone and the whole wall is back: not a block missing, not a block twice.
  await expect.poll(() => fragmentCount(page), { timeout: SLOW }).toBe(start);
  await expect.poll(() => blockCount(page), { timeout: SLOW }).toBe(startBlocks);
});
