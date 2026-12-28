# gwenjs/examples

Small, playable games that validate the GWEN framework for real. Each game is an independent package in `games/<name>/`, built against the packages of the **stack** (the latest green push run of `ci.yml` on `gwenjs/gwen@v1-alpha`, plus the satellites at their `integration/hooks` head), never against npm. Each game has a Playwright test that plays it.

## Games

| Game | Kind | Packages validated |
|---|---|---|
| `hello` | skeleton: a square moved with the arrow keys (exists) | `input`, `renderer-html` |
| `first-level` | a first game: hero, moving platform, coin and enemy, composables only | `physics2d` (`useCharacterController`, `useKinematicBody`, `useDynamicBody`, sensors, `defineCollisions`), `input`, `renderer-html`, `defineStore` |
| `lift3d` | a 3D lift that carries a hero, and a camera that follows, composables only | `physics3d` (`useKinematicBody`, `useCharacterController`), `renderer-three`, `camera3d` follow, `input` |
| `shmup` | 2D shoot'em up (planned) | actor pools, `physics2d` sensors and collisions, `input` keyboard and gamepad, `camera2d` shake, `audio`, `renderer-html` HUD, scene navigation |
| `platformer` | 2D platformer (planned) | `physics2d` dynamic and kinematic bodies, `camera2d` follow, scene navigation, layouts / `placeActor`, `onEnter` / `onExit` with `await` |
| `puzzle` | box-pushing puzzle, no physics (planned) | WASM variant `light`, systems with `useQuery`, `defineHooks` + `GwenRuntimeHooks`, mouse and touch input, scene transitions, undo |
| `rts` | simple harvest RTS (planned) | many actors, batch systems, mouse box selection, `camera2d` pan and zoom, `renderer-html` with many elements, `audio`, enemy AI |
| `sandbox3d` | destructible 3D sandbox (planned) | `physics3d`, `physics3d-fracture`, `renderer-three`, `camera3d` orbit, `audio`, `inspector` |

## Run a game locally

Needs `git`, Node 22+, **pnpm 10** (CI uses 10; the runner stops on another major) and a logged-in `gh` (`gh auth status`).

```sh
node scripts/run-game.mjs hello
```

This is the command CI runs, for one game. It:

1. fetches `scripts/stack/` of `gwenjs/gwen@v1-alpha`;
2. finds the newest green **push** run of `ci.yml` on `gwenjs/gwen@v1-alpha` with `scripts/stack/latest-run.mjs` (never a pinned id: it reads the commits from git and asks the runs of each one), prints its id and commit, and downloads its `stack-tarballs` artifact (kept 7 days: the runner says so if it expired);
3. copies `games/<name>` to `.stack/work/<name>`;
4. runs `registry.mjs run` from `.stack/`: it publishes the stack and the nine satellites of `GWEN_STACK_PUBLISH` (`.github/workflows/stack-all.yml` in gwen) into a throw-away registry, installs the game, then runs `playwright install chromium`, `gwen build`, `tsc --noEmit` and `playwright test`.

Everything fetched goes in `.stack/` (git-ignored). `.stack/work/<name>` keeps its `node_modules`, so you can rerun a single step there, for example `cd .stack/work/hello && pnpm exec playwright test`.

## Add a game

1. Create `games/<name>/` as an independent package (no root workspace). Copy `games/hello/` as a start: `package.json` (`@gwenjs/*` versions are the placeholder `1.0.0-integration.0.g0000000`), `gwen.config.ts`, `tsconfig.json`, `playwright.config.ts`, `src/`, `tests/`.
2. Put a `README.md` in it with a "Frictions" section: every time you read framework source because a doc was missing or wrong, say what you needed and which doc.
3. Run `node scripts/run-game.mjs <name>`.
4. Open a pull request. CI finds the new folder by itself: no workflow edit. Add the game to the table above.

Rules: original games only, plain assets (CSS shapes, inline SVG, Web Audio sounds), no external download, tests on an observable effect with no sleep as assertion, never patch the framework from this repo.

## gwen init

Tried on 2026-12-03: `gwen init` cannot create a game against the stack registry. Through the runner's throw-away registry (`registry.mjs run --satellite` with `cli` and `input` published, then `pnpm exec gwen init probe --modules ''` and `pnpm install` in `probe/`), `init` wrote the project but `pnpm install` failed with `ERR_PNPM_NO_MATCHING_VERSION  No matching version found for @gwenjs/core@^0.2.2`: the generated `package.json` pins `^0.2.2` (the npm `latest` of `@gwenjs/core`, read from npm, not from the registry in use), and the stack only holds `1.0.0-integration.*`. The registry rewrites ranges only in the top-level `package.json` of the satellite, not in a generated subfolder. So games are laid out like the stack playground (`gwen@v1-alpha:.github/selftest/stack-playground/`): one folder per game, `@gwenjs/*` at the placeholder version, `gwen build` then Playwright against `gwen preview`.
