import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";
import { CELL, OnCell } from "../board";
import { WallTag } from "../components";

/** A wall cell: a dark leaf-green block. Never moves. */
export const Wall = defineActor(
  definePrefab([OnCell, { def: WallTag, defaults: {} }]),
  () => {
    const transform = useTransform();
    const id = useEntityId();
    const html = useHTML("board", String(id));
    onStart(() => {
      const { x, y } = transform.world;
      html.mount(
        `<div data-wall style="width:${CELL}px;height:${CELL}px;box-sizing:border-box;background:#1d4136;border:2px solid #2f6b55;border-radius:8px"></div>`,
      );
      // Drawn at the start pose now: `follow` reads the transform only from a later frame, and an unplaced slot
      // sits at world (0, 0), the centre of the viewport.
      html.syncWorldPosition(x, y);
      html.follow(id);
    });
  },
);
