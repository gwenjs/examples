import { expect, test, type Page } from "@playwright/test";
import { WIDTH } from "../src/constants";

/** The pad the gamepad test drives: the game reads it through `navigator.getGamepads`, like a real one. */
interface TestPad {
  axes: number[];
  buttons: { pressed: boolean; touched: boolean; value: number }[];
}

declare global {
  interface Window {
    testPad?: TestPad;
  }
}

/**
 * Holds Enter until the scene `scene` is on screen. Held, not `press`: a key that goes down and up
 * between two frames is never seen by the input plugin. Pressed again until it is taken, because the game over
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
    navigator.getGamepads = () => [pad as Partial<Gamepad> as Gamepad, null, null, null];
  });
  const setPad = (axisX: number, buttonA: boolean) =>
    page.evaluate(
      ([x, a]) => {
        const pad = window.testPad;
        if (pad === undefined) throw new Error("the test pad is not installed");
        pad.axes[0] = x;
        pad.buttons[0] = { pressed: a, touched: a, value: a ? 1 : 0 };
      },
      [axisX, buttonA] as const,
    );

  await page.goto("/");
  await expect(page.locator("[data-scene=title]")).toBeVisible();
  await setPad(0, true); // button A starts the game
  try {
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
  } finally {
    await setPad(0, false);
  }
});

test("restarting after the game over resets the score and the lives", async ({ page }) => {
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

  // Wave 1 flies down the column where the ship starts. A second game that went on with the counters of the
  // first one would skip it: wave 2 enemies sway around other columns.
  const ship = await page.locator("[data-ship]").boundingBox();
  if (ship === null) throw new Error("the ship is not on screen");
  const shipColumn = ship.x + ship.width / 2;
  const enemyColumns = () =>
    page.locator("[data-enemy]").evaluateAll((elements) =>
      elements
        .filter((element) => element.checkVisibility())
        .map((element) => {
          const box = element.getBoundingClientRect();
          return box.x + box.width / 2;
        }),
    );
  await expect
    .poll(async () => (await enemyColumns()).some((column) => Math.abs(column - shipColumn) < 6), { timeout: 8_000 })
    .toBe(true);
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
 * among the places where no bullet will hit the ship on the way or once there. A bullet is followed from one look to the
 * next, to know where it is going.
 */
function createPilot(fieldWidth: number) {
  let previous: { at: number; shots: Spot[] } = { at: 0, shots: [] };

  return (view: View, at: number): Direction => {
    const { ship } = view;
    const before = previous;
    previous = { at, shots: view.shots };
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

test("the boss can be beaten: the game over scene shows the result won", async ({ page }) => {
  // Three waves and the boss, played by a bot in real time: about a minute.
  test.setTimeout(240_000);
  await startGame(page);

  const pilot = createPilot(800);
  let held: Direction = 0;
  const hold = async (next: Direction) => {
    if (next === held) return;
    if (held === -1) await page.keyboard.up("ArrowLeft");
    if (held === 1) await page.keyboard.up("ArrowRight");
    if (next === -1) await page.keyboard.down("ArrowLeft");
    if (next === 1) await page.keyboard.down("ArrowRight");
    held = next;
  };

  await page.keyboard.down("Space");
  try {
    await expect
      .poll(
        async () => {
          const view = await page.evaluate(look);
          await hold(pilot(view, Date.now()));
          return view.result;
        },
        { timeout: 200_000, intervals: [20] },
      )
      .not.toBeNull();
  } finally {
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.up("ArrowRight");
  }
  await expect(page.locator("[data-gameover-result=won]")).toBeVisible();
});
