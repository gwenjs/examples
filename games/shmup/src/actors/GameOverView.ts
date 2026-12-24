import { defineActor, onStart } from "@gwenjs/core/actor";
import { useHTML } from "@gwenjs/renderer-html";
import { shape } from "../dom";
import type { Result } from "../state";

const PAGE = "position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;font-family:monospace;color:#f4f1de";

function line(css: string, text: string, attrs: Record<string, string> = {}): HTMLElement {
  const element = shape(css, attrs);
  element.textContent = text;
  return element;
}

/** The game over screen: the result (`data-gameover-result` is "lost" or "won") and the final score. */
export const GameOverView = defineActor((props: { score: number; result: Result }) => {
  const html = useHTML("hud", "gameover");
  onStart(() => {
    const won = props.result === "won";
    html.mount(
      shape(PAGE, { "data-scene": "gameover" }, [
        line(
          `font-size:48px;font-weight:700;letter-spacing:.15em;color:${won ? "#8ce99a" : "#ff5d73"}`,
          won ? "THE LANTERN GOES OUT" : "THE LIGHT FADES",
          { "data-gameover-result": props.result },
        ),
        line("font-size:20px", `Final score ${props.score}`, { "data-gameover-score": "" }),
        line("font-size:18px;margin-top:24px", "Press ENTER or the gamepad button A to play again"),
      ]),
    );
  });
});
