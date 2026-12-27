import { defineActor } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useStore } from "@gwenjs/core/store";
import { useHTML } from "@gwenjs/renderer-html";
import { Score } from "../store";

export const ScoreText = defineActor(() => {
  const score = useStore(Score);
  const html = useHTML("hud", "score");
  let shown = -1;
  onUpdate(() => {
    if (shown === score.coins) return;
    shown = score.coins;
    html.mount(`<div data-score style="position:fixed;left:16px;top:12px;font:22px monospace">Score ${shown}</div>`); // mount again to change the text
  });
});
