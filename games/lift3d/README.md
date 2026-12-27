# lift3d

A lift, a hero and a follow camera in 3D, on one screen. Composables only. Keys: the four arrows. Walk on the blue lift while it is down: it takes the hero up. Walk off the floor and the hero comes back to the start.

What it shows: a mesh is drawn where its body is. The game moves the bodies and never writes the place of the lift or of the hero, and the lift has a parent that is moved, turned and scaled.

Run it: `node scripts/run-game.mjs lift3d` from the root of the repo. Play it: `cd .stack/work/lift3d && pnpm exec gwen preview --port 4182`, then open `http://localhost:4182`.

| File | What it shows |
|---|---|
| `src/actors/Lift.ts` | `useKinematicBody`, `moveTo` with a place and a rotation, both in the world, and `useThree().attach` |
| `src/actors/Tower.ts` | the parent of the lift: a node with a turn, no mesh |
| `src/actors/Hero.ts` | `useCharacterController`, the keyboard, gravity, `teleport` |
| `src/actors/Camera.ts` | `use3DCamera`, `followThirdPerson`, `lookAt` |
| `src/actors/Floor.ts`, `src/actors/Sun.ts` | a collider with no body is fixed; the lights |
| `src/scenes/Yard.ts` | `spawn` at a place, with a `parent` and a `scale` |
| `tests/drawn.ts` | how the tests read the drawn three.js scene and its camera with no hook in `src` |

## Frictions
`gwen` is `gwen@v1-alpha`. Docs read: `docs/physics/physics3d-composables.md`, `docs/physics/character-controller.md`, `docs/essentials/cameras.md`, `docs/essentials/actors.md`, and `docs/api/index.md` of camera3D.
1. **A collider does not take the scale of the parent, a mesh does**, and the docs do not say it. So `Lift.ts` multiplies the sizes of its box by `world.scaleX`. With the sizes of the mesh as they are, the drawn hero is not on top of the drawn lift.
2. **The docs do not say that `moveTo` of a body takes world numbers under a parent.** Read in `packages/physics3d/src/composables/use-kinematic-body.ts`.
3. **`rotation` of a place turns about z only**, so the parent needs an actor of its own to turn about y (`Tower.ts`).
4. **`docs/essentials/cameras.md` has no follow.** `follow` and `followThirdPerson` are only in the docs of camera3D.
5. **A lift that comes down on the hero goes through it.** Measured: the drawn hero sinks 0.2 m in the floor, then stands in the lift, and can walk out. The docs of the 3D controller do not speak of it.

The docs say to drive a platform with `setVelocity`. A lift driven with `moveTo` carries the hero too: the test `the hero that stands on the lift goes up with it` measures it.
