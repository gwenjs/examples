import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";
import { CELL, OnCell } from "../board";
import { TargetTag } from "../components";

/** A soil bed: a dashed amber ring where a pod has to go. Never moves. */
export const Target = defineActor(
  definePrefab([OnCell, { def: TargetTag, defaults: {} }]),
  () => {
    const transform = useTransform();
    const id = useEntityId();
    const html = useHTML("board", String(id));
    onStart(() => {
      const { x, y } = transform.world;
      html.mount(
        `<div data-target style="width:${CELL}px;height:${CELL}px"><svg width="${CELL}" height="${CELL}" viewBox="0 0 40 40" style="display:block"><circle cx="20" cy="20" r="12" fill="#3a2a12" stroke="#e8c15a" stroke-width="3" stroke-dasharray="5 4"/></svg></div>`,
      );
      // Drawn at the start pose now: `follow` reads the transform only from a later frame, and an unplaced slot
      // sits at world (0, 0), the centre of the viewport.
      html.syncWorldPosition(x, y);
      html.follow(id);
    });
  },
);
