import { expect, test, type Page } from "@playwright/test";
import type { Object3D, Scene } from "@gwenjs/renderer-three/three";

// Headless WebGL (SwiftShader) is slow on CI: every wait is generous, and it is a condition, never a sleep.
const SLOW = 90_000;
test.setTimeout(150_000);

type Kind = "slab" | "ball" | "block";
interface Position {
  x: number;
  y: number;
  z: number;
}
/** What `drawn` finds by its geometry: a mesh carries its geometry type and size, nothing else names it. */
interface Shaped extends Object3D {
  geometry: { type: string; parameters?: { width?: number; radius?: number } };
}
/** The ball positions the in-page recorder has seen, one per animation frame. */
interface Trace {
  positions: Position[];
  stop(): void;
}

declare global {
  interface Window {
    /** The three.js scene, announced by three.js itself to the devtools stub of `observeScene`. */
    scene?: Scene;
    __THREE_DEVTOOLS__?: EventTarget;
    /** World positions of the meshes of `kind` in the drawn scene. */
    drawn?: (kind: Kind) => Position[];
    ballTrace?: Trace;
  }
}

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

/**
 * Lets the spec read the drawn 3D scene: the canvas is not DOM and the game has no hook.
 * three.js announces every Scene it creates to `window.__THREE_DEVTOOLS__`: a browser-side stub, set before the page loads.
 */
async function observeScene(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const target = new EventTarget();
    target.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (scene.isScene) window.scene = scene;
    });
    window.__THREE_DEVTOOLS__ = target;
    const isShaped = (object: Object3D): object is Shaped => "geometry" in object;
    window.drawn = (kind) => {
      const found: Position[] = [];
      window.scene?.traverse((object) => {
        if (!isShaped(object)) return;
        const { type, parameters } = object.geometry;
        const matches =
          (kind === "slab" && type === "BoxGeometry" && parameters?.width === 60) ||
          (kind === "block" && type === "BoxGeometry" && parameters?.width === 1) ||
          (kind === "ball" && type === "SphereGeometry" && parameters?.radius === 0.45);
        if (!matches) return;
        object.updateWorldMatrix(true, false);
        const e = object.matrixWorld.elements;
        found.push({ x: e[12], y: e[13], z: e[14] });
      });
      return found;
    };
  });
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

test("the slab is drawn with its top where the blocks stand", async ({ page }) => {
  await observeScene(page);
  await open(page);
  await expect.poll(() => blockCount(page), { timeout: SLOW }).toBeGreaterThan(0);
  // A mesh the renderer has not posed yet is at y = 0: the bottom row is at 0.5 only once one frame was drawn.
  const lowestBlock = async (): Promise<number> =>
    Math.min(...(await page.evaluate(() => window.drawn?.("block") ?? [])).map((block) => block.y));
  await expect.poll(lowestBlock, { timeout: SLOW }).toBeCloseTo(0.5, 1);

  const [slab, ...extra] = await page.evaluate(() => window.drawn?.("slab") ?? []);
  expect(extra).toHaveLength(0);
  if (!slab) throw new Error("the slab is not in the drawn scene");
  const slabTop = slab.y + 0.5;
  const blockBottom = (await lowestBlock()) - 0.5;
  expect(Math.abs(slabTop)).toBeLessThan(0.02);
  expect(Math.abs(slabTop - blockBottom)).toBeLessThan(0.02);
});

test("a thrown ball bounces on the ground", async ({ page }) => {
  await observeScene(page);
  await open(page);
  // One position per animation frame, from the frame the ball exists. Cancelled in `finally`.
  await page.evaluate(() => {
    const positions: Position[] = [];
    let frame = 0;
    const sample = (): void => {
      const [ball] = window.drawn?.("ball") ?? [];
      if (ball) positions.push(ball);
      frame = requestAnimationFrame(sample);
    };
    frame = requestAnimationFrame(sample);
    window.ballTrace = { positions, stop: () => cancelAnimationFrame(frame) };
  });
  const trace = (): Promise<Position[]> => page.evaluate(() => window.ballTrace?.positions ?? []);
  const size = page.viewportSize();
  if (!size) throw new Error("the page has no viewport");

  try {
    // Bottom-right corner: the ball goes steeply down and to the right, lands in front of the wall and misses it.
    await page.mouse.click(size.width - 20, size.height - 20);
    await expect.poll(async () => settled(await trace()), { timeout: SLOW }).toBe(true);

    const flight = flightOf(await trace());
    const landing = flight.findIndex((p) => p.y <= 0.6);
    const rebound = Math.max(...flight.slice(landing + 1).map((p) => p.y));
    // Measured: 5.2 m with ball 0.7 and ground 0.5; 1.27 m with the ground alone (0.5, ball 0). 3 m is between.
    expect(rebound).toBeGreaterThan(3);
    // Never drawn sunk into the slab, as long as it is over the slab (60 m wide).
    const onSlab = flight.filter((p) => Math.abs(p.x) <= 29 && Math.abs(p.z) <= 29);
    expect(Math.min(...onSlab.map((p) => p.y))).toBeGreaterThanOrEqual(0.4);
  } finally {
    await page.evaluate(() => window.ballTrace?.stop());
  }
});

/** The trace from the first posed frame: the ball starts 3.8 m up, a ball at y = 0 is a mesh the renderer has not posed yet. */
function flightOf(trace: Position[]): Position[] {
  const start = trace.findIndex((p) => p.y > 1);
  return start < 0 ? [] : trace.slice(start);
}

/** After the landing, the ball had 240 frames (4 s at 60 Hz, twice the flight of a 0.6 rebound) or fell off the slab. */
function settled(trace: Position[]): boolean {
  const flight = flightOf(trace);
  const landing = flight.findIndex((p) => p.y <= 0.6);
  if (landing < 0) return false;
  return flight.length - landing >= 240 || (flight.at(-1)?.y ?? 0) < -1;
}
