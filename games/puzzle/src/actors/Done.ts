import { defineActor, definePrefab, onStart, useEntityId } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";

/** The end screen: all levels solved. */
export const Done = defineActor(definePrefab([]), (props: { moves: number }) => {
  const id = useEntityId();
  const html = useHTML("hud", String(id));
  onStart(() => {
    html.mount(
      `<div data-done style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;font-size:28px">` +
        `<strong>The garden is lit.</strong>` +
        `<span style="font-size:18px">Last level solved in ${props.moves} moves.</span>` +
        `</div>`,
    );
  });
});
