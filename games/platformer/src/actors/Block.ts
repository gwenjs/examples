import { defineActor, onStart, useEntityId } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";
import type { BlockDef } from "../levels/data";

/** A fixed block of ground. It is a physics box and a CSS box. A collider with no body composable is static. */
export const Block = defineActor((props: BlockDef) => {
  const id = useEntityId();
  useBoxCollider({ w: props.w, h: props.h, group: Groups.ground });
  const html = useHTML("world", String(id));
  onStart(() => {
    const { w, h } = props;
    const grass = props.kind === "ground" ? "border-top:8px solid #6a994e;" : "border-top:8px solid #bc4749;";
    const body = props.kind === "ground" ? "#5c4033" : "#8d6e63";
    html.mount(
      `<div data-block="${props.kind}" style="position:relative;left:${-w / 2}px;top:${-h / 2}px;` +
        `box-sizing:border-box;width:${w}px;height:${h}px;background:${body};${grass}"></div>`,
    );
    html.syncWorldPosition(props.x, props.y);
  });
});
