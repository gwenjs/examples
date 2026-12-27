import { expect, type Page } from "@playwright/test";
import type { Mesh, Object3D, Scene } from "@gwenjs/renderer-three/three";

// How the tests see the picture: three.js tells each new Scene to `window.__THREE_DEVTOOLS__`, and a Scene calls its own
// `onBeforeRender` with the camera, once per picture, when every `matrixWorld` is up to date. The game has no hook.

export type Vec = { x: number; y: number; z: number };
export type Pose = Vec & { q: { x: number; y: number; z: number; w: number }; scale: Vec };
/** One picture. `view` is projection x inverse of the camera world matrix, column by column. */
export type Drawn = { lift: Pose | null; hero: Pose | null; camera: Vec; view: number[] };
/** A picture that has both meshes. */
export type Shot = Drawn & { lift: Pose; hero: Pose };

declare global {
  interface Window {
    __THREE_DEVTOOLS__?: EventTarget;
    pictures?: Drawn[];
  }
}

/** One frame of the game, in milliseconds. */
const FRAME = 16;
const SCREEN = { width: 800, height: 600 };

/** Records every picture, from the first one. Call it before `goto`. */
async function record(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pictures: Drawn[] = [];
    window.pictures = pictures;
    const isScene = (value: unknown): value is Scene => typeof value === "object" && value !== null && "isScene" in value;
    const isMesh = (object: Object3D): object is Mesh => "isMesh" in object;
    const poseOf = (object: Object3D): Pose => {
      const [place, turn, scale] = [object.position.clone(), object.quaternion.clone(), object.scale.clone()];
      object.matrixWorld.decompose(place, turn, scale);
      return {
        x: place.x, y: place.y, z: place.z,
        q: { x: turn.x, y: turn.y, z: turn.z, w: turn.w },
        scale: { x: scale.x, y: scale.y, z: scale.z },
      };
    };
    const target = new EventTarget();
    target.addEventListener("observe", (event) => {
      const scene: unknown = event instanceof CustomEvent ? event.detail : null;
      if (!isScene(scene)) return;
      scene.onBeforeRender = (_renderer, _scene, camera) => {
        const eye = camera.matrixWorld.elements;
        const view = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
        const drawn: Drawn = { lift: null, hero: null, camera: { x: eye[12], y: eye[13], z: eye[14] }, view: [...view.elements] };
        scene.traverse((object) => {
          if (!isMesh(object)) return;
          // The hero is the only capsule. The lift is the box that is not the floor: less than 5 m wide in the world.
          if (object.geometry.type === "CapsuleGeometry") drawn.hero = poseOf(object);
          if (object.geometry.type !== "BoxGeometry") return;
          object.geometry.computeBoundingBox();
          const box = object.geometry.boundingBox;
          if (box !== null && box.max.x - box.min.x < 5) drawn.lift = poseOf(object);
        });
        pictures.push(drawn);
      };
    });
    window.__THREE_DEVTOOLS__ = target;
  });
}

/** The pictures with both meshes, from the picture `from` (-1: the last one only). */
export async function shots(page: Page, from = 0): Promise<Shot[]> {
  const found: Shot[] = [];
  for (const { lift, hero, camera, view } of await page.evaluate((start) => window.pictures?.slice(start) ?? [], from)) {
    if (lift !== null && hero !== null) found.push({ lift, hero, camera, view });
  }
  return found;
}

export async function lastShot(page: Page): Promise<Shot> {
  const last = (await shots(page, -1)).at(-1);
  if (last === undefined) throw new Error("no picture has the lift and the hero");
  return last;
}

/** Plays `count` frames of the game and returns their pictures. */
export async function play(page: Page, count: number): Promise<Shot[]> {
  const before = await page.evaluate(() => window.pictures?.length ?? 0);
  await page.clock.runFor(count * FRAME);
  return shots(page, before);
}

/** Plays `count` frames with `key` down. */
export async function hold(page: Page, key: string, count: number): Promise<Shot[]> {
  await page.keyboard.down(key);
  try {
    return await play(page, count);
  } finally {
    await page.keyboard.up(key);
  }
}

/** Plays until `done`; the test fails, with `what`, if it is not true after `max` frames. */
export async function until(page: Page, done: (now: Shot) => boolean, what: string, max = 900): Promise<Shot> {
  let now = await lastShot(page);
  for (let index = 0; index < max && !done(now); index += 5) now = (await play(page, 5)).at(-1) ?? now;
  expect(done(now), `not reached in ${max} frames: ${what}`).toBe(true);
  return now;
}

/** Opens the game on a clock that only the test moves, and plays until the lift and the hero are drawn. */
export async function open(page: Page): Promise<void> {
  await record(page);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");
  const drawn = async (): Promise<number> => {
    await page.clock.runFor(FRAME);
    return (await shots(page)).length;
  };
  // The WASM file loads in real time.
  await expect.poll(drawn, { message: "a picture has the lift and the hero", intervals: [10], timeout: 20_000 }).toBeGreaterThan(0);
}

/** Where a world point is in the picture: -1 to 1 from left to right and from bottom to top. */
export function project({ view: m }: Drawn, { x, y, z }: Vec): { x: number; y: number } {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return { x: (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, y: (m[1] * x + m[5] * y + m[9] * z + m[13]) / w };
}

/** The colour of the canvas, on a screenshot, at each world point. */
export async function colours(page: Page, shot: Shot, points: Vec[]): Promise<{ r: number; g: number; b: number }[]> {
  const image = (await page.locator("canvas").screenshot()).toString("base64");
  const places = points.map((point) => {
    const { x, y } = project(shot, point);
    return { x: Math.round(((x + 1) / 2) * SCREEN.width), y: Math.round(((1 - y) / 2) * SCREEN.height) };
  });
  return page.evaluate(
    async ([source, spots]) => {
      const picture = new Image();
      picture.src = `data:image/png;base64,${source}`;
      await picture.decode();
      const paper = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
      if (paper === null) throw new Error("no 2D canvas");
      paper.drawImage(picture, 0, 0);
      return spots.map((spot) => {
        const [r, g, b] = paper.getImageData(spot.x, spot.y, 1, 1).data;
        return { r, g, b };
      });
    },
    [image, places] as const,
  );
}
