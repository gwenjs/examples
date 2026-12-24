import { defineActor, onStart } from "@gwenjs/core/actor";
import { useHook } from "@gwenjs/core";
import { useStore } from "@gwenjs/core/store";
import { useHTML } from "@gwenjs/renderer-html";
import { Run } from "../store";

/** The HUD: the level number and the coins, in the screen layer. */
export const Hud = defineActor((props: { level: number }) => {
  const html = useHTML("hud", "hud");
  const run = useStore(Run);

  function draw(): void {
    // `update` only sets data attributes: mount again to change the text.
    html.mount(
      '<div style="position:fixed;left:16px;top:12px;display:flex;gap:24px;color:#fff;' +
        'font-size:22px;text-shadow:0 2px 0 #1b2a4a">' +
        `<span data-hud-level>Level ${props.level}</span><span data-hud-coins>Coins ${run.coins}</span></div>`,
    );
  }

  onStart(draw);
  useHook("coin:collect", draw);
});
