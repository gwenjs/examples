import { defineActor, definePrefab, onStart, useEntityId } from "@gwenjs/core/actor";
import { usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import type { BlockDef } from "../levels/data";
import { PX } from "../units";

/** A fixed block of ground. It is a physics box and a CSS box. */
export const Block = defineActor(definePrefab([]), (props: BlockDef) => {
  const id = useEntityId();
  const physics = usePhysics2D();
  // A fixed body at the centre, in metres. Not `useBoxCollider`: its body starts at the pose of the
  // transform, which the layout gives in pixels for the DOM.
  physics.addRigidBody(id, "fixed", props.x, props.y);
  physics.addBoxCollider(id, props.w / 2, props.h / 2, { layer: "ground" });
  const html = useHTML("world", String(id));
  onStart(() => {
    const w = props.w * PX;
    const h = props.h * PX;
    const grass = props.kind === "ground" ? "border-top:8px solid #6a994e;" : "border-top:8px solid #bc4749;";
    const body = props.kind === "ground" ? "#5c4033" : "#8d6e63";
    html.mount(
      `<div data-block="${props.kind}" style="position:relative;left:${-w / 2}px;top:${-h / 2}px;` +
        `box-sizing:border-box;width:${w}px;height:${h}px;background:${body};${grass}"></div>`,
    );
    // In pixels, by hand: physics2d writes the pose of the body, in metres, into the transform.
    html.syncWorldPosition(props.x * PX, props.y * PX);
  });
});
