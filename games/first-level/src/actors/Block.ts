import { defineActor, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";

// The floor and the walls. A collider with no body composable is fixed.
export const Block = defineActor((props: { name: string; w: number; h: number }) => {
  const transform = useTransform();
  useBoxCollider({ w: props.w, h: props.h, group: Groups.ground });
  const html = useHTML("world", String(useEntityId()));
  onStart(() => {
    html.mount(`<div data-block="${props.name}" style="position:relative;left:${-props.w / 2}px;top:${-props.h / 2}px;` +
      `width:${props.w}px;height:${props.h}px;background:#5c4033"></div>`);
    html.syncWorldPosition(transform.world.x, transform.world.y);
  });
});
