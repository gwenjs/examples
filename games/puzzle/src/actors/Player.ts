import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate, useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { CELL, OnCell } from "../board";
import { GridPos, PlayerTag } from "../components";

/** The firefly keeper. The rules move its `GridPos`; this actor puts the DOM element on that cell. */
export const Player = defineActor(
  definePrefab([OnCell, { def: PlayerTag, defaults: {} }]),
  (props) => {
    const transform = useTransform();
    const id = useEntityId();
    const pos = useComponent(GridPos);
    const html = useHTML("board", String(id));
    onStart(() => {
      const { x, y } = transform.world;
      html.mount(
        `<div data-player style="width:${CELL}px;height:${CELL}px"><svg width="${CELL}" height="${CELL}" viewBox="0 0 40 40" style="display:block;filter:drop-shadow(0 0 6px #8fffd0)"><circle cx="20" cy="20" r="11" fill="#8fffd0"/><circle cx="16" cy="18" r="2.2" fill="#08171a"/><circle cx="24" cy="18" r="2.2" fill="#08171a"/></svg></div>`,
      );
      // Drawn at the start pose now: `follow` reads the transform only from a later frame, and an unplaced slot
      // sits at world (0, 0), the centre of the viewport.
      html.syncWorldPosition(x, y);
      html.follow(id);
    });
    onUpdate(() => {
      transform.setPosition(props.ox + pos.col * CELL, props.oy + pos.row * CELL);
    });
    return { pos };
  },
);
