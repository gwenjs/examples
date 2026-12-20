# hello

The smallest game of the repo: a red square that the arrow keys move.

- Packages: `@gwenjs/input` (keyboard), `@gwenjs/renderer-html` (the square is a DOM element, `follow` places it on the entity).
- Config: each module is an imported value, its options are the argument of the call, typed by the module:

  ```ts
  import input from "@gwenjs/input/module";
  import rendererHtml from "@gwenjs/renderer-html/module";

  export default defineConfig({
    mainScene: "Game",
    modules: [input(), rendererHtml({ layers: { hud: { order: 100, coordinate: "world" } } })],
  });
  ```

- Run it: `node scripts/run-game.mjs hello` from the repo root.
- Test: `tests/hello.spec.ts` presses ArrowRight with the real keyboard and waits (`expect.poll`) until the square's DOM x grew. No test hook.
- Served as built: `playwright.config.ts` starts `gwen preview` on port 4173.

## Frictions

Each line: what I needed, which doc was missing or wrong. Source citations are `repo@branch:path:line`, read in this session.

1. **Input contexts: no way to register them worked.** Two forms are documented. The first is the module tuple `modules: [['@gwenjs/input', { contexts: [GameplayContext], defaultActiveContexts: ['gameplay'] }]]` (`input@integration/hooks:docs/guide/contexts.md:81-86`, `docs/guide/getting-started.md:72-76`); the README shows the plugin factory form `InputPlugin({ contexts: [GameplayContext, MenuContext] })` (`README.md:384`). I tried only the config-key form `input: { contexts: [GameplayContext] }` (the `configKey: "input"` of `src/module.ts:16`), not the tuple form, and `gwen build` stopped: `APP:CONFIG_INVALID: "input.contexts.0.bindings.0.action.id" expected a JSON-serializable value, received [symbol]`. The other documented way, `player.registerContext(VehicleContext)` (`docs/guide/contexts.md:96`), has no implementation: `registerContext` appears only in comments (`src/actions/define-input-schema.ts:21`, `src/contexts/define-input-context.ts:8`) and in the error message of `src/contexts/input-context.ts:39`, which tells the user to call it; `PlayerInput` has `activateContext` (`src/players/player-input.ts:184`) but no `registerContext`. So I could not use the action system (`defineInputSchema` + `useAction`). This game reads the keys with `useKeyboard().isPressed(Keys.ArrowRight)` instead, the "raw key states" escape hatch (`src/composables/use-keyboard.ts:6`). Needed: read framework source to find out; missing doc: a working way to register a context.
2. **Input docs disagree on the config API.** `README.md:32` imports `defineConfig` from `@gwenjs/app`; `docs/guide/getting-started.md:15` imports it from `@gwenjs/core`. This game uses `@gwenjs/app`, as the stack playground does (`gwen@v1-alpha:.github/selftest/stack-playground/gwen.config.ts:1`). The guide also calls `useAction` inside `onUpdate` (`docs/guide/getting-started.md:92`); the README calls it in the setup body (`README.md:104`).
3. **renderer-html docs show a different placement API than the one that works.** README and examples place an element with `syncWorldPosition(Position.x[entityId], ...)` (`renderer-html@integration/hooks:README.md:55`, `docs/examples/world-space.md:36`). `follow(entity)` is only named in the API list of the README (`README.md:66`) and not in `docs/api/html-handle.md`, whose `HTMLHandle` interface (lines 6-12) lists `mount`, `update`, `setVisible`, `syncWorldPosition` and `unmount`. I used `useTransform()` + `html.follow(id)` as the stack playground does (`gwen@v1-alpha:.github/selftest/stack-playground/src/actors/Marker.ts:12`). I did not search the gwen docs for `useTransform`; I copied it from the playground.
4. **`gwen init` is not usable against the stack registry.** See the README of the repo, section "gwen init".
