import { emit } from "@gwenjs/core";
import { defineActor, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { use2DCamera } from "@gwenjs/camera2d";
import { Keys, useKeyboard } from "@gwenjs/input";
import { useViewportManager } from "@gwenjs/renderer-core";
import { useBoxCollider, useCharacterController, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { beep } from "../audio";
import { Groups } from "../groups";
import { CAMERA_Y, GRAVITY, KILL_Y, PX } from "../units";

/** Run speed, px/s. */
const RUN = 6 * PX;
/** Jump speed, px/s: with `GRAVITY` the apex is 2.4 m above the take-off. */
const JUMP = 12 * PX;

const FACE =
  '<svg width="50" height="50" viewBox="0 0 50 50">' +
  '<rect x="2" y="2" width="46" height="46" rx="12" fill="#2a9d8f"/>' +
  '<rect x="8" y="6" width="34" height="9" rx="4" fill="#e9c46a"/>' +
  '<circle cx="17" cy="28" r="5" fill="#fff"/><circle cx="33" cy="28" r="5" fill="#fff"/>' +
  '<circle cx="19" cy="29" r="2.5" fill="#264653"/><circle cx="35" cy="29" r="2.5" fill="#264653"/>' +
  "</svg>";

/** The hero: a small lantern-headed walker. A character controller, driven by the arrow keys and Space. */
export const Player = defineActor(() => {
  const id = useEntityId();
  const physics = usePhysics2D();
  const keyboard = useKeyboard();
  const html = useHTML("world", String(id));
  // The camera needs a transform to follow, and the body makes its own only when the factory ends.
  useTransform();
  // It climbs no step: the hero has to jump onto a block.
  const hero = useCharacterController({ stepHeight: 0, snapToGround: 0 });
  useBoxCollider({ w: PX, h: PX, group: Groups.hero });
  // The first level spawns the player before `engine:init` declared the viewport "main": do it here.
  const viewports = useViewportManager();
  if (!viewports.get("main")) viewports.set("main", { x: 0, y: 0, width: 1, height: 1 });
  // Bounds with no height: the camera follows the hero sideways only.
  use2DCamera({
    follow: id,
    lerp: 0.15,
    position: { x: 0, y: CAMERA_Y },
    bounds: { x: -100_000, y: CAMERA_Y, width: 200_000, height: 0 },
  });

  let x = 0;
  let y = 0;
  let fallen = false;

  onStart(() => {
    html.mount(`<div data-player style="position:relative;left:-25px;top:-25px;width:50px;height:50px">${FACE}</div>`);
  });

  onUpdate((dt) => {
    const at = physics.getPosition(id);
    if (!at) return;
    x = at.x;
    y = at.y;
    // Not `html.follow`: it draws between two steps, the camera does not, and the hero shakes above 60 Hz (README Frictions 15).
    html.syncWorldPosition(x, y);

    const run = Number(keyboard.isPressed(Keys.ArrowRight)) - Number(keyboard.isPressed(Keys.ArrowLeft));
    const jump = keyboard.isPressed(Keys.Space) || keyboard.isPressed(Keys.ArrowUp);
    // Half of the gravity of a step before the move and half after: the body moves at the mean speed of the step.
    const half = (GRAVITY * dt) / 2;
    // In the air, from the real speed of the last step: a block over the head ends the jump.
    let vy = (physics.getLinearVelocity(id)?.y ?? 0) + half;
    if (hero.grounded) {
      vy = jump ? -JUMP : 0;
      if (jump) beep(520, 70);
    }
    hero.move({ x: run * RUN, y: vy + half }, dt);

    if (y > KILL_Y && !fallen) {
      fallen = true;
      beep(140, 300);
      emit("level:fell");
    }
  });

  return { position: (): { x: number; y: number } => ({ x, y }) };
});
