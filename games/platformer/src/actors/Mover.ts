import { defineActor, definePrefab, onDestroy, onStart, useEntityId } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import type { EntityId } from "@gwenjs/core";
import { useKinematicBody, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import type { MoverDef } from "../levels/data";
import { PX } from "../units";

/** Velocity (m/s) of every live moving platform, so a rider can move with it. */
const velocities = new Map<EntityId, { x: number; y: number }>();

/** The velocity of the platform `entity`, or zero when it is not a moving platform. */
export function platformVelocity(entity: EntityId): { x: number; y: number } {
  return velocities.get(entity) ?? { x: 0, y: 0 };
}

/** A kinematic platform that goes back and forth along a line. */
export const Mover = defineActor(definePrefab([]), (props: MoverDef) => {
  const id = useEntityId();
  const physics = usePhysics2D();
  const body = useKinematicBody({ initialPosition: { x: props.x, y: props.y }, fixedRotation: true });
  // A kinematic body has no shape: add the box by hand.
  physics.addBoxCollider(id, props.w / 2, props.h / 2, { layer: "ground" });
  const html = useHTML("world", String(id));

  const length = Math.hypot(props.dx, props.dy);
  const ux = props.dx / length;
  const uy = props.dy / length;
  let direction = 1;
  velocities.set(id, { x: 0, y: 0 });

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
  onDestroy(() => {
    velocities.delete(id);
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
    velocities.set(id, { x: vx, y: vy });
    // In pixels, by hand: the transform of a body holds metres.
    html.syncWorldPosition(at.x * PX, at.y * PX);
  });
});
