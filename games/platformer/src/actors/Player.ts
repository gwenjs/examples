import { emit } from "@gwenjs/core";
import { defineActor, definePrefab, onStart, useActorLookup, useEntityId } from "@gwenjs/core/actor";
import { onUpdate, useComponent } from "@gwenjs/core/system";
import { Camera } from "@gwenjs/camera-core";
import { use2DCamera } from "@gwenjs/camera2d";
import { Keys, useKeyboard } from "@gwenjs/input";
import { useViewportManager } from "@gwenjs/renderer-core";
import { useBoxCollider, useDynamicBody, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { beep } from "../audio";
import { CAMERA_Y, KILL_Y, PX } from "../units";
import { Mover } from "./Mover";

/** Run speed, m/s. */
const RUN = 6;
/** Jump speed, m/s: with gravity 30 m/s² the apex is 2.4 m above the take-off. */
const JUMP = 12;

// The camera follows the `Camera` component of its target, not its transform: the player holds an
// inactive one that carries the position to follow.
const PlayerPrefab = definePrefab([{ def: Camera, defaults: { active: 0 } }]);

const FACE =
  '<svg width="50" height="50" viewBox="0 0 50 50">' +
  '<rect x="2" y="2" width="46" height="46" rx="12" fill="#2a9d8f"/>' +
  '<rect x="8" y="6" width="34" height="9" rx="4" fill="#e9c46a"/>' +
  '<circle cx="17" cy="28" r="5" fill="#fff"/><circle cx="33" cy="28" r="5" fill="#fff"/>' +
  '<circle cx="19" cy="29" r="2.5" fill="#264653"/><circle cx="35" cy="29" r="2.5" fill="#264653"/>' +
  "</svg>";

/** The hero: a small lantern-headed walker. A dynamic body, driven by the arrow keys and Space. */
export const Player = defineActor(PlayerPrefab, () => {
  const id = useEntityId();
  const physics = usePhysics2D();
  const keyboard = useKeyboard();
  const camera = useComponent(Camera);
  const movers = useActorLookup(Mover);
  const html = useHTML("world", String(id));
  // A dynamic body is always created at (0, 0): the level is laid out around the player's start.
  const body = useDynamicBody({ fixedRotation: true, layer: "player", mask: ["ground"] });
  // One metre by one metre, with the two lower corners rounded by a ball. A square corner can catch on the side of a platform
  // whose top is level with the ground: the player stopped there and fell, or not, by where it came (README, Frictions 12).
  // The box takes the layer and the mask of the body, a ball needs them. Not `useSphereCollider`: it makes its own fixed body.
  useBoxCollider({ w: 1, h: 0.9, offsetY: -0.05 });
  for (const offsetX of [-0.4, 0.4]) physics.addBallCollider(id, 0.1, { offsetX, offsetY: 0.4, layer: "player", mask: ["ground"] });
  // The first level spawns the player before `engine:init` declared the viewport "main": do it here.
  const viewports = useViewportManager();
  if (!viewports.get("main")) viewports.set("main", { x: 0, y: 0, width: 1, height: 1 });
  use2DCamera({ follow: id, lerp: 0.15, position: { x: 0, y: CAMERA_Y } });

  let x = 0;
  let y = 0;
  let fallen = false;

  onStart(() => {
    html.mount(`<div data-player style="position:relative;left:-25px;top:-25px;width:50px;height:50px">${FACE}</div>`);
  });

  onUpdate(() => {
    const at = physics.getPosition(id);
    if (!at) return;
    x = at.x;
    y = at.y;

    // The platform under the feet, if it moves, carries the player.
    const feet = physics.queryRect(x, y + 0.55, 0.4, 0.08, { mask: ["ground"] });
    const grounded = feet.length > 0;
    const carried = feet.map((entity) => movers.get(entity)?.velocity()).find((v) => v && (v.x !== 0 || v.y !== 0)) ?? { x: 0, y: 0 };

    const run = Number(keyboard.isPressed(Keys.ArrowRight)) - Number(keyboard.isPressed(Keys.ArrowLeft));
    const jump = keyboard.isPressed(Keys.Space) || keyboard.isPressed(Keys.ArrowUp);
    let vy = body.velocity.y;
    if (jump && grounded) {
      vy = -JUMP;
      beep(520, 70);
    }
    // Observed under load (2 of 40 and 2 of 80 runs): pushing into the step in mid-air, the player stopped there with its feet
    // 15 px above the ground. Cause not confirmed (README Frictions 11): do not push while a wall is there.
    const wall = run !== 0 && physics.queryRect(x + run * 0.55, y, 0.08, 0.45, { mask: ["ground"] }).length > 0;
    body.setVelocity((wall ? 0 : run * RUN) + carried.x, vy);

    // Observed: the transform of a dynamic body holds metres (README Frictions 8), so `html.follow` would
    // draw the player 50 times too close to the origin: place the DOM element and the camera in pixels by hand.
    html.syncWorldPosition(x * PX, y * PX);
    camera.x = x * PX;
    camera.y = CAMERA_Y;

    if (y > KILL_Y && !fallen) {
      fallen = true;
      beep(140, 300);
      emit("level:fell");
    }
  });

  return { position: (): { x: number; y: number } => ({ x, y }) };
});
