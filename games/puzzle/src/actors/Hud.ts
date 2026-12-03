import { useHook } from "@gwenjs/core";
import { defineActor, definePrefab, onStart, useEntityId } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";
import { LEVELS } from "../levels";

const BUTTON =
  "pointer-events:auto;white-space:nowrap;cursor:pointer;font:inherit;color:#d8f3e6;background:#1d4136;border:2px solid #2f6b55;border-radius:8px;padding:4px 12px";

/** The screen overlay: level, move counter, undo and restart buttons. Redrawn on each move hook. */
export const Hud = defineActor(definePrefab([]), (props: { level: number }) => {
  const id = useEntityId();
  const html = useHTML("hud", String(id));
  const draw = (moves: number): void => {
    html.mount(
      `<div data-level="${props.level}" style="position:fixed;left:16px;top:12px;display:flex;gap:16px;align-items:center;white-space:nowrap;font-size:18px">` +
        `<span>Level ${props.level} / ${LEVELS.length}</span>` +
        `<span>Moves <span data-moves>${moves}</span></span>` +
        `<button type="button" data-undo style="${BUTTON}">Undo (Z)</button>` +
        `<button type="button" data-restart style="${BUTTON}">Restart (R)</button>` +
        `</div>` +
        `<div style="position:fixed;left:16px;bottom:12px;font-size:14px;opacity:.7">Arrows move the keeper. Click or tap: step toward the pointer.</div>`,
    );
  };
  useHook("puzzle:moved", (moves) => draw(moves));
  useHook("puzzle:undone", (moves) => draw(moves));
  useHook("puzzle:restarted", () => draw(0));
  onStart(() => draw(0));
});
