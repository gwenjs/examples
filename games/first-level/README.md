# first-level

A first game to read in ten minutes: a hero, a moving platform, a coin and an enemy on one screen. Composables only. Keys: arrows to run, Space or up to jump. Take the coin. Land on the red enemy to remove it. Touch it from the side or from behind and the hero goes back to the start.

Run it: `node scripts/run-game.mjs first-level` from the root of the repo. Play it: `cd .stack/work/first-level && pnpm exec gwen preview --port 4181`, then open `http://localhost:4181`.

| File | What it shows |
|---|---|
| `src/groups.ts` | `defineCollisions`: one table says who touches whom |
| `src/store.ts`, `src/actors/ScoreText.ts` | `defineStore`, `useStore`, `useHTML` in the screen layer |
| `src/actors/Hero.ts` | `useCharacterController`, the keyboard, `groundEntity` for a landing, a sensor for the sides |
| `src/actors/Platform.ts` | `useKinematicBody`, `setVelocity`, a `oneWay` collider |
| `src/actors/Coin.ts` | a sensor, `onEnter`, `release` |
| `src/actors/Enemy.ts` | `useKinematicBody`, `setVelocity`: it walks like the platform |
| `src/actors/Block.ts` | the floor and the walls: a collider with no body is fixed |
| `src/systems/Respawn.ts`, `src/scenes/Level.ts` | `defineSystem`, `useSystem`, `useActor`, `onEnter` |

## Frictions
`gwen` is `gwen@v1-alpha`. Docs read: `docs/physics/physics2d-composables.md`, `docs/physics/character-controller.md`, `docs/api/physics2d.md`, `docs/api/physics-core.md`.
1. **The handle of `useCharacterController` has no `teleport`**; the three other bodies have it (`docs/api/physics2d.md`, "Returns" of each body). So the hero does `self.release()` and `Respawn.ts` spawns a new one. Wanted: `hero.teleport(START[0], START[1])`.
2. **No event at all between a controlled hero and a solid kinematic enemy.** The hero lands on it, runs into its side, or it walks into the hero: neither `onContact` nor `onEnter` runs. The docs do not say it. So the game uses `groundEntity` for a landing and a sensor for the sides. Wanted: `onContact((other, contact) => { if (contact.normalY < -0.7) enemies.get(other)?.squash(); })`. Used: `if (body.groundEntity !== null) enemies.get(body.groundEntity)?.squash();` and `useBoxCollider({ w: SIZE + 8, h: SIZE / 2, sensor: true, group: Groups.heroSides }).onEnter(() => self.release())`.
3. **`html.follow` writes the place one frame later**, so a new actor is drawn at the centre of the screen for a frame or more. Code: `html.syncWorldPosition(transform.world.x, transform.world.y)` before `html.follow(id)`.
4. **With a dynamic enemy that walks away, `onContact` does not start for a hero that runs into its back.** Measured: the hero stops about 2 px behind it for 47 frames, until the enemy turns round. Code: `useDynamicBody()` and `body.setVelocity(SPEED, body.velocity.y)` in `Enemy.ts`, `onContact((other) => ...)` in `Hero.ts`. The cause is not known.
