import { defineActor, onStart } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { onUpdate } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { INVULNERABLE_SECONDS } from "../constants";
import { shape } from "../dom";
import { Run } from "../state";
import { WAVES } from "../waves";

const LABEL = "font:600 14px/1.2 monospace;letter-spacing:.12em;color:#9aa6c4";
const VALUE = "font:700 24px/1.2 monospace;color:#f4f1de";

function counter(label: string, attribute: string): { root: HTMLElement; value: HTMLElement } {
  const title = shape(LABEL);
  title.textContent = label;
  const value = shape(VALUE, { [attribute]: "" });
  return { root: shape("display:flex;flex-direction:column;gap:2px", {}, [title, value]), value };
}

/** Score, lives and wave, drawn over the game. The text of each counter is the bare number. */
export const Hud = defineActor(() => {
  const html = useHTML("hud", "hud");
  const state = useStore(Run);
  const score = counter("SCORE", "data-hud-score");
  const lives = counter("LIVES", "data-hud-lives");
  const wave = counter("WAVE", "data-hud-wave");
  let root: HTMLElement | undefined;

  onStart(() => {
    const row = shape("position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;padding:14px 20px", {}, [
      score.root,
      wave.root,
      lives.root,
    ]);
    root = shape("position:fixed;inset:0;pointer-events:none", { "data-scene": "game" }, [row]);
    html.mount(root);
  });

  onUpdate(() => {
    // Written only when it changed: the DOM is not touched on every frame.
    if (score.value.textContent !== String(state.score)) score.value.textContent = String(state.score);
    if (lives.value.textContent !== String(state.lives)) lives.value.textContent = String(state.lives);
    const waveText = state.wave > WAVES.length ? "BOSS" : String(state.wave);
    if (wave.value.textContent !== waveText) wave.value.textContent = waveText;
    // A red glow on the edges of the screen, fading out while the ship is invulnerable after a hit.
    if (root !== undefined) {
      const left = Math.max(0, state.invulnerableUntil - state.time) / INVULNERABLE_SECONDS;
      root.style.boxShadow = left > 0 ? `inset 0 0 90px rgba(255, 60, 90, ${(left * 0.6).toFixed(2)})` : "none";
    }
  });
});
