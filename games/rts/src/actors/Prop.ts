import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";

/** Static scenery: the ground, the resource field and the decor dunes. One DOM element each, placed once. */
export const PropActor = defineActor(definePrefab([]), (props: { layer: "ground" | "units"; x: number; y: number; html: string }) => {
  const id = useEntityId();
  const transform = useTransform();
  const html = useHTML(props.layer, String(id));
  onStart(() => {
    html.mount(props.html);
    html.follow(id);
    transform.setPosition(props.x, props.y);
  });
});
