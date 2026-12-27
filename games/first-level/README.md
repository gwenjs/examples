# first-level

A first game to read in ten minutes: a hero, a moving platform, a coin and an enemy on one screen. Composables only. Keys: arrows to run, Space or up to jump. Take the coin. Land on the red enemy to remove it. Touch it from the side or from behind and the hero goes back to the start.

Run it: `node scripts/run-game.mjs first-level` from the root of the repo. Play it: `cd .stack/work/first-level && pnpm exec gwen preview --port 4181`, then open `http://localhost:4181`.

| File | What it shows |
|---|---|
| `src/groups.ts` | `defineCollisions`: one table says who touches whom |
| `src/store.ts`, `src/actors/ScoreText.ts` | `defineStore`, `useStore`, `useHTML` in the screen layer |
| `src/actors/Hero.ts` | `useCharacterController`, the keyboard, `onMeet` for the enemy, `teleport` back to the start |
| `src/actors/Platform.ts` | `useKinematicBody`, `setVelocity`, a `oneWay` collider |
| `src/actors/Coin.ts` | a sensor, `onEnter`, `release` |
| `src/actors/Enemy.ts` | `useKinematicBody`, `setVelocity`: it walks like the platform |
| `src/actors/Block.ts` | the floor and the walls: a collider with no body is fixed |
| `src/scenes/Level.ts` | `defineScene`, `useActor`, `onEnter`: the scene spawns everything |

## Frictions
`gwen` is `gwen@v1-alpha`. Docs read: `docs/physics/physics2d-composables.md`, `docs/physics/character-controller.md`, `docs/api/physics2d.md`, `docs/api/physics-core.md`.
1. **`html.follow` writes the place one frame later**, so a new actor is drawn at the centre of the screen for a frame or more. Code: `html.syncWorldPosition(transform.world.x, transform.world.y)` before `html.follow(id)`.
