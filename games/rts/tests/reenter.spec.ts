import { expect, type Page, test } from "@playwright/test";

/** The actors on the page: the entity ids of the units and of the bases, the count of the scenery and of the HUD. */
const actors = (page: Page) =>
  page.evaluate(() => {
    const ids = (selector: string) =>
      [...document.querySelectorAll(selector)].map((node) => node.getAttribute("data-rts-id"));
    return {
      units: ids(".rts-u"),
      bases: ids(".rts-base"),
      props: document.querySelectorAll(".rts-ground, .rts-dune, .rts-field").length,
      huds: document.querySelectorAll(".rts-hud").length,
    };
  });

test("leaving the game and entering it again keeps no actor of the first entry", async ({ page }) => {
  await page.goto("http://localhost:4179/");
  await expect(page.locator("[data-rts-unit]")).toHaveCount(5);
  const first = await actors(page);
  expect(first).toMatchObject({ props: 82, huds: 1 });
  expect(first.bases).toHaveLength(2);

  await page.evaluate(() => window.dispatchEvent(new Event("rts:reenter")));

  // An id holds the generation of its slot: a unit of the second entry never has the id of a unit of the first one.
  await expect
    .poll(async () => {
      const { units } = await actors(page);
      return units.length > 0 && !units.some((id) => first.units.includes(id));
    })
    .toBe(true);
  // Named units are placed units: the second entry runs its frames.
  await expect(page.locator("[data-rts-unit]")).toHaveCount(5);
  const second = await actors(page);
  expect(second).toMatchObject({ props: 82, huds: 1 });
  expect(second.units).toHaveLength(5);
  expect(second.bases).toHaveLength(2);
  expect(second.bases.filter((id) => first.bases.includes(id))).toEqual([]);
});

test("entering the game again starts with the first credits, with no reset by hand", async ({ page }) => {
  await page.goto("http://localhost:4179/");
  const credits = page.locator("[data-rts-credits]");
  await expect(credits).toHaveText("100");

  // A harvester costs 50: the credits of this entry are no longer the first ones.
  await page.locator('[data-rts-build="harvester"]').click();
  await expect(credits).toHaveText("50");

  await page.evaluate(() => window.dispatchEvent(new Event("rts:reenter")));

  await expect(credits).toHaveText("100");
  await expect(page.locator("[data-rts-unit]")).toHaveCount(5);
});
