import { defineActor, onStart, useEntityId } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useKinematicBody, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import type { MoverDef } from "../levels/data";
import { PX } from "../units";

/** A kinematic platform that goes back and forth along a line. Its `velocity` (m/s) lets a rider move with it. */
export const Mover = defineActor((props: MoverDef) => {
  const id = useEntityId();
  const physics = usePhysics2D();
  const body = useKinematicBody({ fixedRotation: true });
  // A kinematic body has no shape: add the box by hand.
  physics.addBoxCollider(id, props.w / 2, props.h / 2, { layer: "ground" });
  const html = useHTML("world", String(id));

  const length = Math.hypot(props.dx, props.dy);
  const ux = props.dx / length;
  const uy = props.dy / length;
  let direction = 1;
  let velocity = { x: 0, y: 0 };

  onStart(() => {
    const w = props.w * PX;
    const h = props.h * PX;
    html.mount(
      `<div data-block="mover" style="position:relative;left:${-w / 2}px;top:${-h / 2}px;` +
        `box-sizing:border-box;width:${w}px;height:${h}px;border-radius:6px;` +
        `background:repeating-linear-gradient(90deg,#f4a261 0 12px,#e76f51 12px 24px)"></div>`,
    );
    // The first `onUpdate` comes one frame after the element is drawn.
    html.syncWorldPosition(props.x * PX, props.y * PX);
  });
  onUpdate(() => {
    const at = physics.getPosition(id);
    if (!at) return;
    // Distance travelled along the line: turn round at both ends.
    const travelled = (at.x - props.x) * ux + (at.y - props.y) * uy;
    if (travelled >= length) direction = -1;
    else if (travelled <= 0) direction = 1;
    const vx = ux * props.speed * direction;
    const vy = uy * props.speed * direction;
    body.setVelocity(vx, vy);
    velocity = { x: vx, y: vy };
    // In pixels, by hand: the transform of a body holds metres.
    html.syncWorldPosition(at.x * PX, at.y * PX);
  });

  return { velocity: (): { x: number; y: number } => velocity };
});
