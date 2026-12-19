import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { CELL, type Placement } from "../board";
import { GridPos, TargetTag } from "../components";

/** A soil bed: a dashed amber ring where a pod has to go. Never moves. */
export const Target = defineActor(
  definePrefab([
    { def: GridPos, defaults: { col: 0, row: 0 } },
    { def: TargetTag, defaults: {} },
  ]),
  (props: Placement) => {
    const transform = useTransform();
    const id = useEntityId();
    const pos = useComponent(GridPos);
    const html = useHTML("board", String(id));
    pos.$set({ col: props.col, row: props.row });
    onStart(() => {
      const x = props.ox + props.col * CELL;
      const y = props.oy + props.row * CELL;
      transform.setPosition(x, y);
      html.mount(
        `<div data-target style="width:${CELL}px;height:${CELL}px"><svg width="${CELL}" height="${CELL}" viewBox="0 0 40 40" style="display:block"><circle cx="20" cy="20" r="12" fill="#3a2a12" stroke="#e8c15a" stroke-width="3" stroke-dasharray="5 4"/></svg></div>`,
      );
      // Placed on its cell now: `follow` reads the transform only from a later frame, and an unplaced slot
      // sits at world (0, 0), the centre of the viewport.
      html.syncWorldPosition(x, y);
      html.follow(id);
    });
  },
);
