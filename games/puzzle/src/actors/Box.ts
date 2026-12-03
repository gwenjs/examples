import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate, useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { BoxTag, GridPos } from "../components";
import { CELL, type Placement } from "../board";

/** A glow pod. The rules move its `GridPos`; this actor puts the DOM element on that cell. */
export const Box = defineActor(
  definePrefab([
    { def: GridPos, defaults: { col: 0, row: 0 } },
    { def: BoxTag, defaults: {} },
  ]),
  (props: Placement) => {
    const transform = useTransform();
    const id = useEntityId();
    const pos = useComponent(GridPos);
    const html = useHTML("board", String(id));
    pos.$set({ col: props.col, row: props.row });
    onStart(() => {
      transform.setPosition(props.ox + pos.col * CELL, props.oy + pos.row * CELL);
      html.mount(
        `<div data-box style="width:${CELL}px;height:${CELL}px"><svg width="${CELL}" height="${CELL}" viewBox="0 0 40 40" style="display:block"><rect x="4" y="4" width="32" height="32" rx="10" fill="#d98b2b" stroke="#ffd37a" stroke-width="2"/><circle cx="20" cy="20" r="6" fill="#ffe9a8"/></svg></div>`,
      );
      html.follow(id);
    });
    onUpdate(() => {
      transform.setPosition(props.ox + pos.col * CELL, props.oy + pos.row * CELL);
    });
  },
);
