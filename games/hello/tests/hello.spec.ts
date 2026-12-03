import { expect, test } from "@playwright/test";

test("arrow right moves the square", async ({ page }) => {
  await page.goto("/");
  const square = page.locator("[data-hello-square]");
  await expect(square).toBeVisible();
  const x = async () => (await square.boundingBox())?.x ?? Number.NaN;
  const before = await x();
  expect(before).not.toBeNaN();

  await page.keyboard.down("ArrowRight");
  try {
    await expect.poll(x).toBeGreaterThan(before);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
});
