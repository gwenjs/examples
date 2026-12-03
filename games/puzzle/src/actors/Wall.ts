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
      transform.setPosition(props.ox + props.col * CELL, props.oy + props.row * CELL);
      html.mount(
        `<div data-wall style="width:${CELL}px;height:${CELL}px;box-sizing:border-box;background:#1d4136;border:2px solid #2f6b55;border-radius:8px"></div>`,
      );
      html.follow(id);
    });
  },
);
