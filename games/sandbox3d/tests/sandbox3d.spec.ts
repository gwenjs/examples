import { expect, test, type Page } from "@playwright/test";
import type { Object3D, Scene } from "@gwenjs/renderer-three/three";
import { aim } from "../src/aim";
import { wallCells } from "../src/wall";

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
type DrawnKind = "ball" | "block" | "fragment";
/** World pose of one mesh: `q` is its quaternion. */
interface Pose extends Position {
  q: { x: number; y: number; z: number; w: number };
}
/** What the pose recorder has seen of one mesh: its first and last drawn poses. */
interface Track {
  kind: DrawnKind;
  first: Pose;
  last: Pose;
  /** False once the mesh has left the scene. */
  live: boolean;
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
    /** One track per mesh, in drawing order, kept after the mesh is gone. */
    tracks?: Track[];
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

/** One frame of the game, in milliseconds: one step of the physics at most (1/60 s). */
const FRAME = 16;

/**
 * Gives the page a clock that only the test moves. Call it before `goto`. In real time a slow machine draws one frame for
 * many steps of the physics, and what the recorder calls the first pose is then a place the mesh has already moved to.
 */
async function ownTheClock(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
}

/** Plays the game frame by frame until `done`: a condition that is not true yet costs one frame, never real time. */
async function playUntil(page: Page, done: () => Promise<boolean>): Promise<void> {
  await expect
    .poll(
      async () => {
        await page.clock.runFor(FRAME);
        return done();
      },
      { intervals: [10], timeout: SLOW },
    )
    .toBe(true);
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

/**
 * Records the first and last drawn poses of every ball, block and fragment, read on each animation frame from before the
 * first one: a mesh cannot start somewhere and move before it is seen. Call it after `observeScene`; it ends with the page.
 */
async function trackPoses(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const byMesh = new Map<Object3D, Track>();
    window.tracks = [];
    const isShaped = (object: Object3D): object is Shaped => "geometry" in object;
    const kindOf = ({ type, parameters }: Shaped["geometry"]): DrawnKind | undefined => {
      if (type === "BoxGeometry" && parameters?.width === 1) return "block";
      if (type === "SphereGeometry" && parameters?.radius === 0.45) return "ball";
      // The only geometry built by hand in the game is the one of the shards.
      return type === "BufferGeometry" ? "fragment" : undefined;
    };
    const sample = (): void => {
      requestAnimationFrame(sample);
      for (const track of byMesh.values()) track.live = false;
      window.scene?.traverse((object) => {
        const kind = isShaped(object) ? kindOf(object.geometry) : undefined;
        if (!kind) return;
        object.updateWorldMatrix(true, false);
        const e = object.matrixWorld.elements;
        // A mesh the renderer has not posed yet is exactly at the origin.
        if (e[12] === 0 && e[13] === 0 && e[14] === 0) return;
        const { x, y, z, w } = object.getWorldQuaternion(object.quaternion.clone());
        const pose = { x: e[12], y: e[13], z: e[14], q: { x, y, z, w } };
        const track = byMesh.get(object);
        if (track) {
          track.last = pose;
          track.live = true;
          return;
        }
        const added: Track = { kind, first: pose, last: pose, live: true };
        byMesh.set(object, added);
        window.tracks?.push(added);
      });
    };
    requestAnimationFrame(sample);
  });
}

async function tracksOf(page: Page, kind: DrawnKind): Promise<Track[]> {
  return (await page.evaluate(() => window.tracks ?? [])).filter((track) => track.kind === kind);
}

function distance(a: Position, b: Position): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

test("every block of the wall starts at its cell", async ({ page }) => {
  await observeScene(page);
  await trackPoses(page);
  await ownTheClock(page);
  await page.goto("/");
  const cells = wallCells();
  await playUntil(page, async () => (await tracksOf(page, "block")).length === cells.length);

  const starts = (await tracksOf(page, "block")).map((block) => block.first);
  // 5 cm: the first frame has already let the block fall for one step.
  const empty = cells.filter((cell) => !starts.some((start) => distance(start, cell) < 0.05));
  expect(empty).toEqual([]);
});

test("a thrown ball starts in front of the camera, on the clicked ray", async ({ page }) => {
  await observeScene(page);
  await trackPoses(page);
  await ownTheClock(page);
  await page.goto("/");
  await playUntil(page, async () => (await tracksOf(page, "block")).length > 0);
  const size = page.viewportSize();
  if (!size) throw new Error("the page has no viewport");
  const click = { x: size.width / 4, y: size.height / 4 };
  const { origin, velocity } = aim((click.x / size.width) * 2 - 1, 1 - (click.y / size.height) * 2, size.width / size.height, 0);

  await page.mouse.click(click.x, click.y);
  await playUntil(page, async () => (await tracksOf(page, "ball")).length > 0);

  const [ball, ...others] = await tracksOf(page, "ball");
  if (!ball) throw new Error("the ball was never drawn");
  expect(others).toEqual([]);
  // Exact: a ball is spawned after the physics step, and a frame of 16 ms holds one step at most, so it is first drawn before it has moved.
  expect(distance(ball.first, origin)).toBeLessThan(0.01);
});

test("the fragments start at the place of the broken block, turned by the hit", async ({ page }) => {
  await observeScene(page);
  await trackPoses(page);
  await ownTheClock(page);
  await page.goto("/");
  await playUntil(page, async () => (await tracksOf(page, "block")).length > 0);
  const size = page.viewportSize();
  if (!size) throw new Error("the page has no viewport");

  // The top-right block, 4 m away from the origin. Off its centre, so that the hit turns it.
  await page.mouse.click(size.width / 2 + 130, size.height / 2 - 90);
  await playUntil(page, async () => (await tracksOf(page, "fragment")).length > 0);

  // One read: the blocks and the fragments of the same frame.
  const tracks = await page.evaluate(() => window.tracks ?? []);
  const broken = tracks.filter((track) => track.kind === "block" && !track.live).map((block) => block.last);
  const starts = tracks.filter((track) => track.kind === "fragment").map((fragment) => fragment.first);
  // The hit moves the block for one step before it breaks, and that step is never drawn.
  const strays = starts.filter((start) => !broken.some((block) => distance(start, block) < 2));
  expect(strays).toEqual([]);
  // Every piece of a block starts in the pose of that block.
  expect(new Set(starts.map((start) => JSON.stringify(start))).size).toBe(broken.length);
  // Measured: 0.13 for this hit. A piece that starts with no rotation has 0.
  const unturned = starts.filter((start) => Math.hypot(start.q.x, start.q.y, start.q.z) < 0.01);
  expect(unturned).toEqual([]);

  // The place: in x and y the block has hardly moved between its last drawn pose and the break (measured 0.06 and 0.04 m),
  // and the ball (thrown along -z) pushed it on in z (measured -0.65 m).
  const lastBlock = tracks.find((track) => track.kind === "block" && !track.live)?.last;
  const ball = tracks.find((track) => track.kind === "ball")?.last;
  if (!lastBlock || !ball) throw new Error("no broken block or no ball was drawn");
  const misplaced = starts.filter(
    (start) => Math.abs(start.x - lastBlock.x) > 0.25 || Math.abs(start.y - lastBlock.y) > 0.25 || start.z - lastBlock.z > 0 || start.z - lastBlock.z < -1.5,
  );
  expect(misplaced).toEqual([]);
  // The turn: a push along -z at a point (rx, ry) off the centre turns the block about (-ry, rx, 0). Measured: x -0.13, y 0.145, z -0.03.
  const [rx, ry] = [ball.x - lastBlock.x, ball.y - lastBlock.y];
  const wrongTurn = starts.filter(
    ({ q }) => Math.sign(q.x) !== -Math.sign(ry) || Math.sign(q.y) !== Math.sign(rx) || Math.abs(q.z) > 0.5 * Math.hypot(q.x, q.y),
  );
  expect(wrongTurn).toEqual([]);
});
