import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { CELL, type Placement } from "../board";
import { GridPos, WallTag } from "../components";

/** A wall cell: a dark leaf-green block. Never moves. */
export const Wall = defineActor(
  definePrefab([
    { def: GridPos, defaults: { col: 0, row: 0 } },
    { def: WallTag, defaults: {} },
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
        `<div data-wall style="width:${CELL}px;height:${CELL}px;box-sizing:border-box;background:#1d4136;border:2px solid #2f6b55;border-radius:8px"></div>`,
      );
      // Placed on its cell now: `follow` reads the transform only from a later frame, and an unplaced slot
      // sits at world (0, 0), the centre of the viewport.
      html.syncWorldPosition(x, y);
      html.follow(id);
    });
  },
);
