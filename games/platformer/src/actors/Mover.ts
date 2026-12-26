import { defineActor, onStart, useEntityId } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBoxCollider, useKinematicBody, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";
import type { MoverDef } from "../levels/data";

/** A kinematic platform that goes back and forth along a line. It carries the hero that stands on it. */
export const Mover = defineActor((props: MoverDef) => {
  const id = useEntityId();
  const physics = usePhysics2D();
  const body = useKinematicBody({ fixedRotation: true });
  useBoxCollider({ w: props.w, h: props.h, group: Groups.ground });
  const html = useHTML("world", String(id));

  const length = Math.hypot(props.dx, props.dy);
  const ux = props.dx / length;
  const uy = props.dy / length;
  let direction = 1;

  onStart(() => {
    const { w, h } = props;
    html.mount(
      `<div data-block="mover" style="position:relative;left:${-w / 2}px;top:${-h / 2}px;` +
        `box-sizing:border-box;width:${w}px;height:${h}px;border-radius:6px;` +
        `background:repeating-linear-gradient(90deg,#f4a261 0 12px,#e76f51 12px 24px)"></div>`,
    );
    // The first `onUpdate` comes one frame after the element is drawn.
    html.syncWorldPosition(props.x, props.y);
  });
  onUpdate(() => {
    const at = physics.getPosition(id);
    if (!at) return;
    // Distance travelled along the line: turn round at both ends.
    const travelled = (at.x - props.x) * ux + (at.y - props.y) * uy;
    if (travelled >= length) direction = -1;
    else if (travelled <= 0) direction = 1;
    body.setVelocity(ux * props.speed * direction, uy * props.speed * direction);
    html.syncWorldPosition(at.x, at.y);
  });
});
