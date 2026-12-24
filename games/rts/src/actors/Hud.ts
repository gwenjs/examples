import { defineActor, onDestroy, onStart } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { onUpdate } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { COST, Game, type UnitKind } from "../state";

const CSS = `
html,body{margin:0;width:100%;height:100%;overflow:hidden}body{position:relative}
.rts-hud{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;font:14px/1.2 system-ui,sans-serif;color:#fff}
.rts-bar{position:absolute;left:0;top:0;right:0;display:flex;gap:16px;align-items:center;padding:8px 12px;background:#2a1d10cc}
.rts-bar b{font-size:18px}.rts-bar button{pointer-events:auto;padding:6px 12px;border:0;border-radius:4px;background:#d9a441;color:#2a1d10;font-weight:700;cursor:pointer}
.rts-bar button[data-rts-affordable="false"]{opacity:.4;cursor:not-allowed}
.rts-box{position:absolute;display:none;border:1px solid #7fe0ff;background:#7fe0ff33}
.rts-banner{position:absolute;left:0;right:0;top:40%;text-align:center;font-size:56px;font-weight:800;text-shadow:0 2px 8px #000}
.rts-u{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;background:#4da3a0;border:2px solid #17413f;box-sizing:border-box}
.rts-u[data-rts-unit="harvester"]{border-radius:6px}.rts-u[data-rts-unit="fighter"]{clip-path:polygon(50% 0,100% 100%,0 100%);border:0}
.rts-u:not([data-rts-unit]){visibility:hidden}
.rts-u[data-rts-team="enemy"]{background:#c9503c;border-color:#5a1a10}
.rts-u[data-rts-selected]{outline:2px solid #7fe0ff;outline-offset:2px}
.rts-base{position:absolute;width:130px;height:130px;margin:-65px 0 0 -65px;background:#4da3a0;border:6px solid #17413f;box-sizing:border-box;border-radius:14px}
.rts-base[data-rts-base="enemy"]{background:#c9503c;border-color:#5a1a10}.rts-base i{position:absolute;inset:36px;background:#17413f55;border-radius:50%}
.rts-ground{position:absolute;left:0;top:0;width:3000px;height:2000px;background:#d8b878}
.rts-field{position:absolute;width:140px;height:140px;margin:-70px 0 0 -70px;border-radius:50%;background:radial-gradient(#e8a23a,#b8741e);border:3px dashed #7a4a12;box-sizing:border-box}
.rts-dune{position:absolute;width:90px;height:34px;margin:-17px 0 0 -45px;border-radius:50%;background:#c9a565}
`;

/** The screen layer: credits, build buttons, selection count, base health, selection box, result banner. */
export const HudActor = defineActor(() => {
  const state = useStore(Game);
  const html = useHTML("hud", "hud");
  const root = document.createElement("div");
  root.className = "rts-hud";
  root.innerHTML = `<style>${CSS}</style>
    <div class="rts-bar">
      <span>Credits <b data-rts-credits></b></span>
      <button data-rts-build="harvester">Harvester (${COST.harvester})</button>
      <button data-rts-build="fighter">Fighter (${COST.fighter})</button>
      <span>Selected <b data-rts-selected-count></b></span>
      <span>Base <b data-rts-base-hp></b></span>
      <span>Field <b data-rts-field-left></b></span>
    </div>
    <div class="rts-box" data-rts-selection-box></div>
    <div class="rts-banner" hidden></div>`;
  const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const credits = q("[data-rts-credits]");
  const selected = q("[data-rts-selected-count]");
  const baseHp = q("[data-rts-base-hp]");
  const fieldLeft = q("[data-rts-field-left]");
  const box = q(".rts-box");
  const banner = q(".rts-banner");
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-rts-build]")];
  for (const button of buttons) {
    button.addEventListener("click", () => state.buildQueue.push(button.dataset.rtsBuild as UnitKind));
  }
  const noMenu = (e: Event) => e.preventDefault();
  const onButton = (type: "down" | "up") => (e: MouseEvent) => {
    // Only a press on the bar is its own (the build buttons): a release always reaches the game, so a drag that ends over the bar closes.
    if (type === "down" && e.target instanceof Element && e.target.closest(".rts-bar")) return;
    state.pointer.events.push({ type, button: e.button, x: e.clientX, y: e.clientY });
  };
  const onDown = onButton("down");
  const onUp = onButton("up");
  const onMove = (e: MouseEvent) => {
    state.pointer.x = e.clientX;
    state.pointer.y = e.clientY;
  };
  onStart(() => {
    html.mount(root);
    window.addEventListener("contextmenu", noMenu);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("mousemove", onMove);
  });
  onDestroy(() => {
    window.removeEventListener("contextmenu", noMenu);
    window.removeEventListener("mousedown", onDown);
    window.removeEventListener("mouseup", onUp);
    window.removeEventListener("mousemove", onMove);
  });
  onUpdate(() => {
    credits.textContent = String(Math.floor(state.credits));
    selected.textContent = String(state.selection.length);
    fieldLeft.textContent = String(Math.floor(state.fieldLeft));
    const base = document.querySelector("[data-rts-base='player']");
    baseHp.textContent = base?.getAttribute("data-rts-hp") ?? "0";
    for (const button of buttons) {
      button.setAttribute("data-rts-affordable", String(state.credits >= COST[button.dataset.rtsBuild as UnitKind]));
    }
    const b = state.box;
    box.style.display = b ? "block" : "none";
    if (b) {
      box.style.left = `${Math.min(b.x0, b.x1)}px`;
      box.style.top = `${Math.min(b.y0, b.y1)}px`;
      box.style.width = `${Math.abs(b.x1 - b.x0)}px`;
      box.style.height = `${Math.abs(b.y1 - b.y0)}px`;
    }
    banner.hidden = state.result === "";
    if (state.result) {
      banner.textContent = state.result === "win" ? "Victory" : "Defeat";
      banner.setAttribute("data-rts-result", state.result);
    }
  });
});
