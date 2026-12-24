import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate, useQuery } from "@gwenjs/core/system";
import { Carrier, Move } from "../components";
import { FIELD, Game } from "../state";

const DRAG_MIN = 4;
const CLICK_PICK = 16;
const SPREAD = 30;

/** Left drag = box selection (a plain click picks the unit under it); right click = order for the selected units. */
export const SelectionSystem = defineSystem(() => {
  const state = useStore(Game);
  const walkers = useQuery([Move, Carrier]);
  let drag: { x: number; y: number } | null = null;

  /** Client px to world px through the camera: the view centre is the screen centre, one world px is `zoom` screen px. */
  const toWorld = (sx: number, sy: number) => ({
    x: state.cam.x + (sx - window.innerWidth / 2) / state.cam.zoom,
    y: state.cam.y + (sy - window.innerHeight / 2) / state.cam.zoom,
  });

  const pick = (x0: number, y0: number, x1: number, y1: number) => {
    const [left, right] = [Math.min(x0, x1), Math.max(x0, x1)];
    const [top, bottom] = [Math.min(y0, y1), Math.max(y0, y1)];
    state.selection = [];
    for (const node of document.querySelectorAll<HTMLElement>('[data-rts-unit][data-rts-team="player"]')) {
      const r = node.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const inside = cx >= left && cx <= right && cy >= top && cy <= bottom;
      node.toggleAttribute("data-rts-selected", inside);
      if (inside) state.selection.push(node.dataset.rtsId ?? "");
    }
  };

  const order = (sx: number, sy: number) => {
    const at = toWorld(sx, sy);
    const onField = Math.hypot(at.x - FIELD.x, at.y - FIELD.y) < FIELD.r;
    let slot = 0;
    for (const chunk of walkers) {
      const move = chunk.get(Move);
      const carrier = chunk.get(Carrier);
      for (let row = 0; row < chunk.count; row += 1) {
        if (!state.selection.includes(String(chunk.entityId(row)))) continue;
        const harvests = onField && carrier.cap[row]! > 0;
        carrier.job[row] = harvests ? 1 : 0;
        move.tx[row] = harvests ? FIELD.x : at.x + ((slot % 4) - 1.5) * SPREAD;
        move.ty[row] = harvests ? FIELD.y : at.y + Math.floor(slot / 4) * SPREAD;
        move.mode[row] = 2;
        slot += 1;
      }
    }
  };

  onUpdate(() => {
    for (const event of state.pointer.events.splice(0)) {
      if (event.type === "down" && event.button === 0) drag = { x: event.x, y: event.y };
      if (event.type === "down" && event.button === 2 && state.selection.length > 0) order(event.x, event.y);
      if (event.type === "up" && event.button === 0 && drag) {
        if (Math.hypot(event.x - drag.x, event.y - drag.y) > DRAG_MIN) pick(drag.x, drag.y, event.x, event.y);
        else pick(drag.x - CLICK_PICK, drag.y - CLICK_PICK, drag.x + CLICK_PICK, drag.y + CLICK_PICK);
        drag = null;
      }
    }
    const { x, y } = state.pointer;
    state.box = drag && Math.hypot(x - drag.x, y - drag.y) > DRAG_MIN ? { x0: drag.x, y0: drag.y, x1: x, y1: y } : null;
  });
});
