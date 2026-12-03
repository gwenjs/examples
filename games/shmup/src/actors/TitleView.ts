import { defineActor, definePrefab, onStart } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";
import { shape } from "../dom";

const PAGE = "position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;font-family:monospace;color:#f4f1de";

function line(css: string, text: string): HTMLElement {
  const element = shape(css);
  element.textContent = text;
  return element;
}

/** The title screen. */
export const TitleView = defineActor(definePrefab([]), () => {
  const html = useHTML("hud", "title");
  onStart(() => {
    html.mount(
      shape(PAGE, { "data-scene": "title" }, [
        line("font-size:56px;font-weight:700;letter-spacing:.2em;color:#ffd166;text-shadow:0 0 24px #ef8354", "MOTHLIGHT"),
        line("font-size:16px;color:#9aa6c4", "Three waves of drifters, then the Lantern Warden."),
        line("font-size:20px;margin-top:24px", "Press ENTER or the gamepad button A to start"),
        line("font-size:14px;color:#9aa6c4;margin-top:18px", "Move: arrows, WASD or left stick   Fire: SPACE or button A"),
      ]),
    );
  });
});
