import { useHook } from "@gwenjs/core";
import { defineActor, definePrefab, onStart, useEntityId } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";
import type { SandboxState } from "../state";

const BUTTON =
  "pointer-events:auto;white-space:nowrap;cursor:pointer;font:inherit;color:#e6edf5;background:#26364a;border:2px solid #3d5573;border-radius:8px;padding:4px 12px";

/** The screen overlay: live fragment and block counts, reset and orbit buttons. Redrawn on each hook that changes the count. */
export const Hud = defineActor(definePrefab([]), (props: { state: SandboxState }) => {
  const id = useEntityId();
  const html = useHTML("hud", String(id));
  const draw = (): void => {
    html.mount(
      `<div data-sandbox-hud style="position:fixed;left:16px;top:12px;display:flex;gap:16px;align-items:center;white-space:nowrap;font-size:18px">` +
        `<span>Fragments <span data-fragments>${props.state.fragmentIds.size}</span></span>` +
        `<span>Blocks <span data-blocks>${props.state.blocks.size}</span></span>` +
        `<button type="button" data-reset style="${BUTTON}">Reset (R)</button>` +
        `<button type="button" data-orbit style="${BUTTON}">${props.state.orbiting ? "Stop orbit" : "Orbit"} (O)</button>` +
        `</div>` +
        `<div style="position:fixed;left:16px;bottom:12px;font-size:14px;opacity:.7">Click the scene to throw a ball at the wall.</div>`,
    );
  };
  useHook("sandbox:count", draw);
  useHook("sandbox:broke", draw);
  useHook("sandbox:reset", draw);
  useHook("sandbox:orbit", draw);
  onStart(draw);
});
