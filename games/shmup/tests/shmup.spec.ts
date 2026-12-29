import { expect, test, type Page } from "@playwright/test";
import { WIDTH } from "../src/constants";

/** The pad the gamepad test drives: the game reads it through `navigator.getGamepads`, like a real one. */
interface TestPad {
  axes: number[];
  buttons: { pressed: boolean; touched: boolean; value: number }[];
  /** Called each time the game reads the pad. */
  onRead?: () => void;
}

declare global {
  interface Window {
    testPad?: TestPad;
  }
}

/**
 * Holds Enter until the scene `scene` is on screen. Pressed again until it is taken, because the game over
 * screen ignores the confirm button for its first 0.6 s (GameOverScene); the title does not (`ignoreSeconds` is 0, TitleScene).
 */
async function confirmInto(page: Page, scene: "game") {
  await expect(async () => {
    await page.keyboard.down("Enter");
    try {
      await expect(page.locator(`[data-scene=${scene}]`)).toBeVisible({ timeout: 500 });
    } finally {
      await page.keyboard.up("Enter");
    }
  }).toPass({ timeout: 10_000 });
}

/** Opens the game and presses Enter on the title scene: the game scene shows score 0 and lives 3. */
async function startGame(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-scene=title]")).toBeVisible();
  await confirmInto(page, "game");
  await expect(page.locator("[data-hud-score]")).toHaveText("0");
  await expect(page.locator("[data-hud-lives]")).toHaveText("3");
}

/** Plays a run with no input at all: the enemies fly into the idle ship until the game over scene shows. */
async function loseTheRun(page: Page) {
  await expect(page.locator("[data-scene=gameover]")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[data-gameover-result=lost]")).toBeVisible();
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
  await loseTheRun(page);
});

test("the gamepad stick moves the ship and button A fires", async ({ page }) => {
  // A browser API stub (a connected pad that the test drives), not an engine hook: the game reads it like a real pad.
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: "test pad", index: 0, connected: true, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0], buttons };
    window.testPad = pad;
    navigator.getGamepads = () => {
      window.testPad?.onRead?.();
      return [pad as Partial<Gamepad> as Gamepad, null, null, null];
    };
  });
  // Waits until the game has read the new state: it reads the pad once per frame, so a release and a press between two
  // frames would never be seen, and the button that started the game would not fire (scene change, see below).
  const setPad = (axisX: number, buttonA: boolean) =>
    page.evaluate(
      ([x, a]) => {
        const pad = window.testPad;
        if (pad === undefined) throw new Error("the test pad is not installed");
        pad.axes[0] = x;
        pad.buttons[0] = { pressed: a, touched: a, value: a ? 1 : 0 };
        return new Promise<void>((resolve) => {
          pad.onRead = resolve;
        });
      },
      [axisX, buttonA] as const,
    );

  await page.goto("/");
  await expect(page.locator("[data-scene=title]")).toBeVisible();
  await setPad(0, true); // button A starts the game
  await expect(page.locator("[data-scene=game]")).toBeVisible();
  // Release A: on the current stack, a button held across the scene change does not fire until it is pressed again.
  await setPad(0, false);
  const ship = page.locator("[data-ship]");
  const x = async () => (await ship.boundingBox())?.x ?? Number.NaN;
  // The ship starts at the centre of the play field. A frame drawn before the camera of the game scene is active
  // puts world (0, 0) at the centre of the viewport (renderer-html eb5a9ab): wait until the ship is drawn at its start.
  const centre = async () => {
    const found = await ship.boundingBox();
    return found ? found.x + found.width / 2 : Number.NaN;
  };
  await expect.poll(centre).toBeCloseTo(WIDTH / 2, 0);
  const before = await x();
  expect(before).not.toBeNaN();

  await setPad(1, true); // stick right, button A held: the ship moves right and fires
  await expect.poll(x).toBeGreaterThan(before + 50);
  await expect(page.locator("[data-bullet]").first()).toBeVisible();
});

test("a second game starts with a score of 0, with no reset by hand", async ({ page }) => {
  await startGame(page);

  // Score first: hold fire until the HUD score is above 0, then let the idle ship lose its lives.
  await page.keyboard.down("Space");
  try {
    await expect.poll(async () => Number(await page.locator("[data-hud-score]").textContent()), { timeout: 30_000 }).toBeGreaterThan(0);
  } finally {
    await page.keyboard.up("Space");
  }
  await loseTheRun(page);
  await expect(page.locator("[data-gameover-score]")).not.toHaveText("Final score 0");

  await confirmInto(page, "game");
  await expect(page.locator("[data-hud-score]")).toHaveText("0");
  await expect(page.locator("[data-hud-lives]")).toHaveText("3");
  await expect(page.locator("[data-hud-wave]")).toHaveText("1");
});

test("a second game starts again at wave 1", async ({ page }) => {
  await startGame(page);
  await loseTheRun(page);
  await confirmInto(page, "game");

  // Only wave 1 is made of "straight" enemies. A second game that went on with the counters of the first one would
  // skip it and send the "zigzag" enemies of wave 2. The kind, not the place: on the first frame of the scene its
  // camera is not active yet, the ship is hidden and its box is at another place (800, not 400).
  await expect(page.locator("[data-enemy]:visible").first()).toHaveAttribute("data-enemy", "straight", { timeout: 8_000 });
  await expect(page.locator("[data-hud-wave]")).toHaveText("1");
});

test("the nav hooks cycle Title, Game, GameOver, Game twice", async ({ page }) => {
  // Two lost runs of about ten seconds each.
  test.setTimeout(120_000);
  const scenes = page.locator("[data-scene]");
  await startGame(page);
  await expect(scenes).toHaveCount(1);

  for (let round = 1; round <= 2; round += 1) {
    await loseTheRun(page);
    // One scene at a time: the game scene left when the game over scene came in.
    await expect(scenes).toHaveCount(1);
    await confirmInto(page, "game");
    await expect(scenes).toHaveCount(1);
    // A fresh game scene each time: the counters start over.
    await expect(page.locator("[data-hud-score]")).toHaveText("0");
    await expect(page.locator("[data-hud-lives]")).toHaveText("3");
  }
});

/** Where something is on screen: the centre of its bounding box, in pixels. */
interface Spot {
  x: number;
  y: number;
  /** The value of its `data-enemy` attribute ("straight", "zigzag", "shooter"); empty for the others. */
  kind: string;
}

/** What the pilot sees: the DOM the player sees, nothing else. */
interface View {
  result: string | null;
  ship: Spot | null;
  /** Enemies and the boss. */
  targets: Spot[];
  /** Enemy bullets. */
  shots: Spot[];
}

/** Reads the screen. It runs in the page, so it holds everything it needs. */
function look(): View {
  // Everything that matches `selector` and is not hidden (a pooled actor that is back in its pool is).
  const spots = (selector: string): Spot[] =>
    [...document.querySelectorAll(selector)]
      .filter((element) => element.checkVisibility())
      .map((element) => {
        const box = element.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2, kind: element.getAttribute("data-enemy") ?? "" };
      });
  return {
    result: document.querySelector("[data-gameover-result]")?.getAttribute("data-gameover-result") ?? null,
    ship: spots("[data-ship]")[0] ?? null,
    targets: [...spots("[data-enemy]"), ...spots("[data-boss]")],
    shots: spots("[data-enemy-bullet]"),
  };
}

type Direction = -1 | 0 | 1;

/** Pixels per second of the ship: what the bot assumes when it plans a move. */
const SHIP_SPEED = 320;

/**
 * The bot: it sees what a player sees and returns the direction to hold. It lines the ship up under a target
 * (the newest shooter, so that it dies before it fires; the lowest of the others), but it picks the place to stand
 * among the places where no bullet will hit the ship on the way or once there. The way of a bullet is read over the last
 * 0.1 s: between two frames it may not move at all (a frame of 16 ms, a step of the game of 16.7 ms).
 */
function createPilot(fieldWidth: number) {
  const past: { at: number; shots: Spot[] }[] = [];

  return (view: View, at: number): Direction => {
    const { ship } = view;
    past.push({ at, shots: view.shots });
    if (past.length > 7) past.shift();
    const before = past[0] ?? { at, shots: [] };
    if (ship === null) return 0;

    // Where each bullet will cross the height of the ship, and in how many seconds.
    const seconds = (at - before.at) / 1000;
    const arrivals = view.shots.map((shot) => {
      const last = before.shots.find((candidate) => Math.hypot(candidate.x - shot.x, candidate.y - shot.y) < 40);
      const vx = last !== undefined && seconds > 0 ? (shot.x - last.x) / seconds : 0;
      const vy = last !== undefined && seconds > 0 ? Math.max(60, (shot.y - last.y) / seconds) : 260;
      const wait = (ship.y - shot.y) / vy;
      return { x: shot.x + vx * wait, wait };
    });
    // An enemy about to ram the ship counts too.
    for (const target of view.targets) {
      if (target.y > ship.y - 60 && target.y < ship.y + 12) arrivals.push({ x: target.x, wait: 0.05 });
    }

    const above = view.targets.filter((target) => target.y < ship.y);
    const shooters = above.filter((target) => target.kind === "shooter").sort((a, b) => a.y - b.y);
    const target = shooters[0] ?? above.sort((a, b) => b.y - a.y)[0];
    const goal = target?.x ?? fieldWidth / 2;

    // Is the ship hit if it goes to `x` now, at full speed, and stays there?
    const hits = (x: number) =>
      arrivals.filter((arrival) => {
        const travelled = Math.min(SHIP_SPEED * Math.max(0, arrival.wait), Math.abs(x - ship.x));
        const position = ship.x + Math.sign(x - ship.x) * travelled;
        return arrival.wait > -0.05 && arrival.wait < 3 && Math.abs(arrival.x - position) < 40;
      }).length;

    let best = ship.x;
    let bestCost = Math.abs(goal - ship.x) + 500 * hits(ship.x);
    for (let x = 30; x <= fieldWidth - 30; x += 10) {
      const cost = Math.abs(goal - x) + 500 * hits(x);
      if (cost < bestCost - 1) {
        best = x;
        bestCost = cost;
      }
    }
    return Math.abs(best - ship.x) < 8 ? 0 : best > ship.x ? 1 : -1;
  };
}

/** One frame of the game, in milliseconds. */
const FRAME = 16;

/**
 * Opens the game with a clock that only the test moves, and starts a run. From here on, one `page.clock.runFor(FRAME)` is one
 * frame of the game: the bot sees every frame, on a slow machine too. In real time, a bot that looks late steers from an old
 * picture and loses the run.
 */
async function startGameByFrame(page: Page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto("/");
  const shown = (scene: string) =>
    expect
      .poll(
        async () => {
          await page.clock.runFor(FRAME);
          return page.locator(`[data-scene=${scene}]`).isVisible();
        },
        { intervals: [10] },
      )
      .toBe(true);
  await shown("title");
  await page.keyboard.down("Enter");
  await shown("game");
  await page.keyboard.up("Enter");
}

/** The bot plays the run to its end, one look and one decision per frame. Returns the result the game over scene shows. */
async function playTheRun(page: Page): Promise<string> {
  // The three waves and the boss take about a minute of game time.
  const FRAMES = 200_000 / FRAME;
  const pilot = createPilot(WIDTH);
  let held: Direction = 0;
  await page.keyboard.down("Space");
  try {
    for (let frame = 0; frame < FRAMES; frame += 1) {
      const view = await page.evaluate(look);
      if (view.result !== null) return view.result;
      const next = pilot(view, frame * FRAME);
      if (next !== held) {
        if (held !== 0) await page.keyboard.up(held < 0 ? "ArrowLeft" : "ArrowRight");
        if (next !== 0) await page.keyboard.down(next < 0 ? "ArrowLeft" : "ArrowRight");
        held = next;
      }
      await page.clock.runFor(FRAME);
    }
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.up("ArrowRight");
  }
  throw new Error(`the run has no end after ${FRAMES} frames`);
}

test("the boss can be beaten: the game over scene shows the result won", async ({ page }) => {
  // Three waves and the boss, played by a bot frame by frame.
  test.setTimeout(240_000);
  await startGameByFrame(page);
  expect(await playTheRun(page)).toBe("won");
  await expect(page.locator("[data-gameover-result=won]")).toBeVisible();
});

/** The first frame of one life of a pooled actor: where its element was drawn, and what was drawn with it. */
interface Birth extends Spot {
  /** 1 for the first life of the slot, 2 for its first reuse. */
  life: number;
  /** Where the previous life of the same slot was last drawn, `null` for the first life. */
  before: Spot | null;
  /** What `sources` matched in the same frame: the ship, or the enemies that fire. */
  sources: Spot[];
}

declare global {
  interface Window {
    births?: Birth[];
  }
}

/**
 * Records in the page, on every animation frame, the first visible place of each life of the elements that match
 * `selector`. A slot is the parent of the element: it stays when its pooled actor is reused.
 */
async function recordBirths(page: Page, selector: string, sources: string) {
  await page.evaluate(
    ([wanted, others]) => {
      const births: Birth[] = [];
      window.births = births;
      const slots = new Map<Element, { life: number; last: Spot; shown: boolean }>();
      const spot = (element: Element): Spot => {
        const box = element.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2, kind: element.getAttribute("data-enemy") ?? "" };
      };
      const visible = (query: string) => [...document.querySelectorAll(query)].filter((element) => element.checkVisibility());
      const frame = () => {
        const seen = new Set<Element>();
        for (const element of visible(wanted)) {
          const key = element.parentElement;
          if (key === null) continue;
          seen.add(key);
          const at = spot(element);
          const slot = slots.get(key);
          if (slot?.shown !== true) {
            const life = (slot?.life ?? 0) + 1;
            births.push({ ...at, life, before: slot?.last ?? null, sources: visible(others).map(spot) });
            slots.set(key, { life, last: at, shown: true });
          } else slot.last = at;
        }
        for (const [key, slot] of slots) if (!seen.has(key)) slot.shown = false;
        requestAnimationFrame(frame);
      };
      frame();
    },
    [selector, sources] as const,
  );
}

const births = (page: Page) => page.evaluate(() => window.births ?? []);
const reused = async (page: Page) => (await births(page)).filter((birth) => birth.life > 1);

/** From the centre of the ship to its nose, in pixels. */
const NOSE = 20;

/** Plays the game of `startGameByFrame` until `done`, one frame at a time. A frame of 16 ms holds one step at most. */
const playUntil = (page: Page, done: () => Promise<boolean>) =>
  expect
    .poll(
      async () => {
        await page.clock.runFor(FRAME);
        return done();
      },
      { intervals: [0], timeout: 15_000 },
    )
    .toBe(true);

test("a reused bullet slot shows at the new place on its first rendered frame", async ({ page }) => {
  // By frame: a late frame holds up to 4 steps, and a bullet fired in the first one has already moved when it is drawn.
  await startGameByFrame(page);
  const shipX = async () => (await page.evaluate(look)).ship?.x ?? Number.NaN;
  await playUntil(page, async () => Math.abs((await shipX()) - WIDTH / 2) < 0.5);
  await recordBirths(page, "[data-bullet]", "[data-ship]");

  await page.keyboard.down("Space");
  try {
    await playUntil(page, async () => (await births(page)).length >= 3);
  } finally {
    await page.keyboard.up("Space");
  }
  await playUntil(page, async () => (await page.locator("[data-bullet]:visible").count()) === 0);

  await page.keyboard.down("ArrowLeft");
  try {
    await playUntil(page, async () => (await shipX()) < WIDTH / 2 - 150);
  } finally {
    await page.keyboard.up("ArrowLeft");
  }
  await page.keyboard.down("Space");
  try {
    await playUntil(page, async () => (await reused(page)).length > 0);
  } finally {
    await page.keyboard.up("Space");
  }

  for (const { x, y, life, before, sources } of await births(page)) {
    const ship = sources[0];
    if (ship === undefined) throw new Error("the ship is not on screen");
    expect(Math.abs(x - ship.x), `x of life ${life}`).toBeLessThan(1);
    expect(Math.abs(y - (ship.y - NOSE)), `y of life ${life}`).toBeLessThan(1);
    // The slot really moved: its previous life was in the first column.
    if (before !== null && life === 2) expect(before.x - x).toBeGreaterThan(100);
  }
});

test("a reused enemy slot shows above the field on its first rendered frame", async ({ page }) => {
  await startGame(page);
  await recordBirths(page, "[data-enemy]", "[data-ship]");

  // Let the first enemy come down before it is shot, so that its slot is given back far from the start.
  const lowest = async () => Math.max(0, ...(await page.evaluate(look)).targets.map((target) => target.y));
  await expect.poll(lowest, { timeout: 15_000 }).toBeGreaterThan(150);
  await page.keyboard.down("Space");
  try {
    await expect.poll(async () => Number(await page.locator("[data-hud-score]").textContent())).toBeGreaterThan(0);
  } finally {
    await page.keyboard.up("Space");
  }
  await expect.poll(async () => (await reused(page)).length).toBeGreaterThan(0);

  const [again] = await reused(page);
  expect(again?.before?.y).toBeGreaterThan(60);
  expect(again?.x).toBeCloseTo(WIDTH / 2, 0);
  // It starts 24 px above the field and moves at 140 px/s: one frame (0.1 s at most) keeps it above.
  expect(again?.y).toBeGreaterThan(-25);
  expect(again?.y).toBeLessThan(-9);
});

test("the ship shoots down the whole first wave, the reused enemies too", async ({ page }) => {
  await startGame(page);
  // Six enemies of 100 points in the column of the ship, one per second: each one is shot before the next one comes,
  // so they reuse the same slot. No other enemy crosses that column.
  await page.keyboard.down("Space");
  try {
    await expect(page.locator("[data-hud-score]")).toHaveText("600", { timeout: 20_000 });
  } finally {
    await page.keyboard.up("Space");
  }
  await expect(page.locator("[data-hud-lives]")).toHaveText("3");
});

test("a reused enemy bullet shows under the enemy that fires it, and the end of the run leaves nothing behind", async ({ page }) => {
  // The boss fires enough to reuse the slots: the bot plays the whole run. Won or lost, it does not matter here.
  test.setTimeout(240_000);
  await startGameByFrame(page);
  await recordBirths(page, "[data-enemy-bullet]", "[data-enemy=shooter],[data-boss]");
  await playTheRun(page);

  const again = await reused(page);
  expect(again.length).toBeGreaterThan(0);
  // A shot starts 16 px under the centre of a shooter, 36 px under the one of the boss. It may have moved for one
  // frame (0.1 s at most, 260 px/s down and 90 px/s to the side).
  const astray = again.filter(
    (shot) =>
      !shot.sources.some((source) => {
        const under = shot.y - source.y - (source.kind === "" ? 36 : 16);
        return Math.abs(shot.x - source.x) < 10 && under > -1 && under < 27;
      }),
  );
  expect(astray).toEqual([]);
  // The slots of a scene that ends leave the page at the next picture (gwenjs/renderer-html#76), and only the test draws one.
  await page.clock.runFor(FRAME);
  await expect(page.locator("[data-boss],[data-ship],[data-enemy],[data-bullet],[data-enemy-bullet]")).toHaveCount(0);
});

test("leaving and entering the game again leaves no actor of the first run", async ({ page }) => {
  const all = (selector: string) => page.locator(selector);
  await startGame(page);
  await expect(all("[data-scene=title]")).toHaveCount(0);
  await expect(all("[data-ship]")).toHaveCount(1);

  await loseTheRun(page);
  await expect(all("[data-ship],[data-hud-score],[data-enemy],[data-bullet],[data-scene=game]")).toHaveCount(0);

  await confirmInto(page, "game");
  await expect(all("[data-scene=gameover]")).toHaveCount(0);
  await expect(all("[data-ship]")).toHaveCount(1);
  await expect(all("[data-hud-score]")).toHaveCount(1);
  await expect(all("[data-scene=game]")).toHaveCount(1);
});

/** An enemy shot that vanished next to the ship, which is how it hits: which life of its slot it was, and the lives before and after (0 once the HUD is gone). */
interface ShotHit {
  life: number;
  /** Where the shot was last drawn, from the centre of the ship, in pixels. */
  dx: number;
  dy: number;
  livesBefore: number;
  lives: number;
}

declare global {
  interface Window {
    shotHits?: ShotHit[];
  }
}

/** Records in the page, on every animation frame, each enemy shot that vanishes within reach of the ship. */
async function recordShotHits(page: Page) {
  await page.evaluate(() => {
    const hits: ShotHit[] = [];
    window.shotHits = hits;
    const slots = new Map<Element, { life: number; x: number; y: number; shown: boolean }>();
    const centre = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const livesNow = () => Number(document.querySelector("[data-hud-lives]")?.textContent ?? 0);
    let ship = { x: 0, y: 0 };
    let lives = livesNow();
    const frame = () => {
      const shipNow = document.querySelector("[data-ship]");
      const now = livesNow();
      const seen = new Set<Element>();
      for (const element of document.querySelectorAll("[data-enemy-bullet]")) {
        const key = element.parentElement;
        if (key === null || !element.checkVisibility()) continue;
        seen.add(key);
        const at = centre(element);
        const slot = slots.get(key);
        if (slot === undefined) slots.set(key, { life: 1, ...at, shown: true });
        else if (!slot.shown) Object.assign(slot, { life: slot.life + 1, ...at, shown: true });
        else Object.assign(slot, at);
      }
      for (const slot of slots.values()) {
        if (slot.shown && ![...seen].some((key) => slots.get(key) === slot)) {
          slot.shown = false;
          if (Math.abs(slot.x - ship.x) < 40 && Math.abs(slot.y - ship.y) < 40) {
            hits.push({ life: slot.life, dx: slot.x - ship.x, dy: slot.y - ship.y, livesBefore: lives, lives: now });
          }
        }
      }
      if (shipNow !== null) ship = centre(shipNow);
      lives = now;
      requestAnimationFrame(frame);
    };
    frame();
  });
}

test("a reused enemy bullet that reaches the ship takes a life", async ({ page }) => {
  test.setTimeout(120_000);
  await startGameByFrame(page);
  await recordShotHits(page);

  // The ship parks in the column of the last shooter (x = 710) and never fires, so that shooter lives to fire down on it.
  // It fires 5 s after the first one: the shots that left the field have given their slots back.
  const FRAMES = 60_000 / FRAME;
  let held = true;
  // The first frame of the scene has no camera yet: the ship is not drawn at its place.
  await playUntil(page, async () => Math.abs(((await page.evaluate(look)).ship?.x ?? 0) - WIDTH / 2) < 0.5);
  await page.keyboard.down("ArrowRight");
  try {
    for (let frame = 0; frame < FRAMES; frame += 1) {
      const view = await page.evaluate(look);
      if (view.result !== null) break;
      if (held && (view.ship?.x ?? 0) > 700) {
        await page.keyboard.up("ArrowRight");
        held = false;
      }
      await page.clock.runFor(FRAME);
    }
  } finally {
    await page.keyboard.up("ArrowRight");
  }

  const hits = await page.evaluate(() => window.shotHits ?? []);
  const reusedHit = hits.find((hit) => hit.life > 1 && hit.lives === hit.livesBefore - 1);
  expect(reusedHit, JSON.stringify(hits)).toBeDefined();
});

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

/** Draws `count` frames of a 144 Hz screen. Returns the most bullets seen in one frame. */
const drawBullets = (page: Page, count: number): Promise<number> =>
  page.evaluate(async (frames) => {
    let most = 0;
    for (let frame = 0; frame < frames; frame += 1) {
      await window.drawFrame?.(1000 / 144);
      const shown = [...document.querySelectorAll("[data-bullet]")].filter((element) => element.checkVisibility());
      most = Math.max(most, shown.length);
    }
    return most;
  }, count);

test("the fire key pressed for less than a step fires one bullet at 144 frames per second", async ({ page }) => {
  await page.addInitScript(takeTheFrames);
  await page.goto("/");
  const shown = (scene: string) =>
    expect
      .poll(
        async () => {
          await drawBullets(page, 1);
          return page.locator(`[data-scene=${scene}]`).isVisible();
        },
        { intervals: [10], timeout: 15_000 },
      )
      .toBe(true);
  await shown("title");
  await page.keyboard.press("Enter"); // Down and up, with no frame between.
  await shown("game");
  await drawBullets(page, 72);

  const shots: number[] = [];
  for (let press = 0; press < 5; press += 1) {
    await page.keyboard.press("Space");
    // 0.9 s: the bullet has left the field. A step is 2.4 frames, so each press falls at another place between two steps.
    shots.push(await drawBullets(page, 130));
  }
  expect(shots).toEqual([1, 1, 1, 1, 1]);
});
