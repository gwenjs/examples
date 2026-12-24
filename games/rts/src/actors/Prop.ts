import { defineActor, onStart, useEntityId } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";

/** Static scenery: the ground, the resource field and the decor dunes. One DOM element each, placed once. */
export const PropActor = defineActor((props: { layer: "ground" | "units"; html: string }) => {
  const id = useEntityId();
  const html = useHTML(props.layer, String(id));
  onStart(() => {
    html.mount(props.html);
    html.follow(id);
  });
});
