# puzzle — Glowpod

A box-pushing grid puzzle without physics. You are a firefly keeper in a night greenhouse: push the glow pods onto the soil beds (the dashed rings). 3 levels, a move counter, undo and restart.

- Packages validated: the WASM variant `light` (`engine: { variant: "light" }`), systems with `useQuery` (`MoveSystem`, `SolvedSystem`), custom hooks (`defineHooks` + `GwenRuntimeHooks`, `src/hooks.ts`), `@gwenjs/input` (keyboard, mouse, touch), scene navigation (level 1 -> 2 -> 3 -> done), `@gwenjs/renderer-html` (world layer `board`, screen layer `hud`). Sounds are plain Web Audio beeps (`src/plugins/sound.ts`), no `@gwenjs/audio`.
- Run it: `node scripts/run-game.mjs puzzle` from the repo root (needs pnpm 10 first on `PATH`).
- Served as built: `playwright.config.ts` starts `gwen preview` on port 4176.

## How to play

| Input | Effect |
|---|---|
| Arrow keys | step; a box in the way is pushed if the cell behind it is free |
| `Z` or the Undo button | take the last step back (and put the pushed box back) |
| `R` or the Restart button | take every step back, counter to 0 |
| Mouse click | on a button: that button. Elsewhere: one step along the axis where the pointer is farthest from the keeper |
| Touch tap | same as a mouse click |

A level is solved when every box is on a target. The next level loads by itself. After level 3 an end screen shows the moves of the last level.

## How the game is built

- `src/levels.ts`: the 3 levels as ASCII rows (`#` wall, `.` floor, `P` keeper, `B` box, `T` target) and the parser.
- `src/components.ts`: `GridPos { col, row }` plus the tags `WallTag`, `TargetTag`, `BoxTag`, `PlayerTag`. The rules read and write only `GridPos`.
- `src/board.ts`: `OnCell`, the base prefab of every actor of the board. Its `init` writes the cell in `GridPos` and the start pose with `set.at`.
- `src/actors/`: one actor per kind of cell, drawn with CSS and inline SVG, one cell (40 px) wide. Box and keeper copy their `GridPos` to the transform each frame, and return that live handle so that the rules can write it; `follow` puts the DOM element on the entity. `Hud` and `Done` have no prefab.
- `src/systems/MoveSystem.ts`: input, step, push, undo, restart. It finds a wall, a box or the keeper with `query.some`, `find` and `first`, then reaches the `GridPos` of a box or the keeper with `useActorLookup`. The level state (`src/state.ts`) is a scene store read with `useStore`: a new entry of a level starts again with no reset by hand. No shipped level is entered twice, so only the source test checks it. `SolvedSystem.ts` runs after it and emits `puzzle:solved` once.
- `src/hooks.ts`: `puzzle:moved`, `puzzle:undone`, `puzzle:restarted`, `puzzle:solved`. The HUD redraws on them, `plugins/sound.ts` plays a beep on them, `plugins/navigation.ts` enters the next scene by name on `puzzle:solved`, with the moves as params (`replace(name, { moves })`).
- `src/level.ts`: the scene body shared by `scenes/Level1Scene.ts`, `Level2Scene.ts`, `Level3Scene.ts` (a scene name must be a literal, so one file per level).

## Tests

`tests/puzzle.spec.ts` plays the built game in Chromium with the real keyboard, the real mouse and a real touch (Chrome DevTools Protocol). It has no test hook: it reads the DOM.

| Acceptance (EX-3) | Test |
|---|---|
| a move pushes a box one cell and the counter shows 1 | `a move pushes a box one cell and the counter shows 1`: after one ArrowRight the box DOM x grew by one cell width and `[data-moves]` reads `1` |
| solving level 1 loads level 2 | `solving level 1 loads level 2`: `[data-level]` is `1` after the first push, `2` after the second, and `[data-box]` counts 2 |
| undo puts the box back | `undo puts the box back`: one push, then a real mouse press on `[data-undo]`; the box x is back and `[data-moves]` reads `0` |
| (not an Acceptance line) touch input, validated by this row | `a touch tap beside the keeper steps toward it`: a finger held two cells right of the keeper gives `[data-moves]` `1` and the keeper x grew by one cell; a finger held on `[data-undo]` gives `0` and the keeper x is back |

`solving level 1 loads level 2` also checks, after the first push and a few frames, that the level is still 1 with one box and one move: a level solved too early would show level 2 (2 boxes, 0 moves).

Waits are on conditions (`expect`, `expect.poll`), never on a duration. A key is held until its effect is seen, then released, then two animation frames pass: the game reads `isJustPressed` once per step (60 a second), so two presses in one step count as one.

The touch test dispatches `Input.dispatchTouchEvent` `touchStart`, waits on the effect, then sends `touchEnd`, the same way `hold` does for keys. `a tap shorter than a step moves the keeper once at 144 frames per second` uses `page.touchscreen.tap()`, which sends start and end back to back: the test owns the frames, so no step runs between the two.

Not covered by the tests, still manual: the Restart button (by mouse or touch), the pointer step along the vertical axis, a blocked step, and the end screen after level 3. For the manual check, open the game on a phone or with touch emulation and tap Restart and a point above or below the keeper.

## Frictions

Each line: what I needed, which doc was missing or wrong. Citations are `repo@branch:path:line`, read in this session. `.gwen/types/hooks.d.ts` and the `@gwenjs/vite` files are those of the stack build run by `scripts/run-game.mjs` (`@gwenjs/vite@1.0.0-integration.20261203082856.gaa2d7d7`).

1. **Suspected framework bug (`@gwenjs/vite` does not write `.gwen/types/hooks.d.ts`).** `gwen@v1-alpha:docs/essentials/hooks.md:31-33` says the Vite plugin scans `src/hooks.ts` and writes the `GwenRuntimeHooks` augmentation, "you never write this block by hand". With `export const PuzzleHooks = defineHooks({...})` in `src/hooks.ts`, `gwen build` wrote `.gwen/types/` with `auto-imports.d.ts`, `env.d.ts`, `scenes.d.ts`, `wasm-modules.d.ts` and no `hooks.d.ts`, and `tsc --noEmit` failed with `TS2345: Argument of type '"puzzle:moved"' is not assignable to parameter of type 'GwenRuntimeHookName'`. I read `@gwenjs/vite` `dist/index.js:361-392` (the `gwen:hooks` plugin) and `dist/scanners-DqrwJ9Hr.js:440-475` (the scanner); calling the scanner by hand on this project does return `PuzzleHooks`, so I did not find why the file is missing. The game does not wait for a fix: `src/hooks.ts` carries the manual `GwenRuntimeHooks` block documented at `gwen@v1-alpha:docs/advanced/hooks.md:239-242`. Needed: framework source; missing or wrong doc: `essentials/hooks.md:31-33` (it contradicts `advanced/hooks.md:239`, and the generated file does not appear).
2. **`Keys.KeyZ` does not exist.** `input@integration/hooks:docs/guide/devices.md:36-38` says `Keys` has `Keys.KeyW`; the constants are named by the letter (`Keys.Z`, `Keys.R`, value `"KeyZ"`). I learned it from the `tsc` error (`TS2339: Property 'KeyZ' does not exist on type '{ readonly A: "KeyA"; ...'`), not from source. The same lines import `Keys` from `@gwenjs/input/constants`; this game imports it from `@gwenjs/input` as `games/hello` does.
3. **Fixed in the game: it reads `usePointer()`, whose `isJustPressed` sees a tap shorter than one step. What follows is about `useTouch().points`. Touch: `phase === "began"` is never seen by a system, a short tap is dropped, and positions are not canvas-relative here.** `input@integration/hooks:docs/guide/devices.md:119-122` lists the phases and calls the position "canvas-relative". `input@integration/hooks:src/plugin/index.ts:275-283` runs `touch.update()` on `engine:tick`, and `src/devices/touch.ts:144-148` turns `began` into `stationary` there, before any system runs. I logged the phase of every touch point for 33 frames in a system: only `stationary`. So `MoveSystem` treats a touch id it has not handled yet as a tap. The same `update()` deletes every point whose phase is `ended` or `cancelled` (`input@integration/hooks:src/devices/touch.ts:136-141`), and it runs before the systems: a tap whose touchstart and touchend arrive within one frame is never seen by `MoveSystem` and is lost. The touch test therefore holds the finger until the effect shows. With no canvas the position is the viewport position (`src/devices/touch.ts:219-228`), the same space as the mouse `screenX/screenY`. Needed: framework source; missing doc: how a system sees a short tap (it is dropped) and the coordinate space without a canvas.
4. **Input edges are per step.** Now documented in `devices.md`: a key released and pressed again between two steps reads as one press. `input@integration/hooks:docs/guide/devices.md:20-27` gives the state machine but not what happens when a key goes down, up and down again inside one frame. In this game the second press was lost (the second push of the level 1 test did nothing until a wait was added). The test therefore waits two animation frames after each release (`nextFrames` in `tests/puzzle.spec.ts`). No source read.
5. **World layer origin without a camera.** `renderer-html@integration/hooks:docs/guide/layers.md:54-55` shows the inner div at `translate(vpW/2 - camX/zoom, ...)`, which suggests that world (0, 0) is the middle of the viewport. In the built game, an element at world x = -20 has a DOM x of -20: world (0, 0) is the top-left of the page. `src/level.ts` centred the room from `window.innerWidth/innerHeight`. Since `renderer-html@integration/hooks` `eb5a9ab` ("a world layer with no camera is centred on world (0, 0), no longer top-left", a breaking change) world (0, 0) is the centre of the viewport, as the doc says: `src/level.ts` centres the room on (0, 0). Also, a mounted element sits at world (0, 0) for one frame before `follow` places it, now the centre of the screen: each board actor calls `html.syncWorldPosition` right after `mount`, and the test still waits until its x is above 0 (`laidOut`).
6. **`defineSystem` with parameters.** `gwen@v1-alpha:docs/essentials/systems.md:229-241` shows `defineSystem((target) => ...)` and `useSystem(CombatSystem(player))`; `gwen@v1-alpha:docs/api/core.md:143` types `defineSystem(setup: () => void)` and `core.md:948` types `useSystem(plugins: GwenPlugin[])`. The factory form with a parameter (`useSystem(MoveSystem(state))`) compiled and ran. No source read; the API reference is the page that is out of date.
7. **Three forms of a local plugin.** `gwen@v1-alpha:docs/essentials/scene-router.md:90-96` shows `export default () => ({ name, setup() })`; `gwen@v1-alpha:docs/guide/project-structure.md:205` shows `definePlugin({ provides: [...] }, () => ({ ... }))`; the stack playground uses `definePlugin(() => ({ ... }))` (`gwen@v1-alpha:.github/selftest/stack-playground/src/plugins/probe.ts:37-39`). This game uses the playground form. No source read.
