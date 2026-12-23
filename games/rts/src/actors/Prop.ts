import { defineActor, definePrefab, onStart, useEntityId } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";

const PropPrefab = definePrefab([], { init: (p: { x: number; y: number }, set) => set.at(p.x, p.y) });

/** Static scenery: the ground, the resource field and the decor dunes. One DOM element each, placed once. */
export const PropActor = defineActor(PropPrefab, (props: { layer: "ground" | "units"; x: number; y: number; html: string }) => {
  const id = useEntityId();
  const html = useHTML(props.layer, String(id));
  onStart(() => {
    html.mount(props.html);
    html.follow(id);
  });
});
