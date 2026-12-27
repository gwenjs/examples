import { emit } from "@gwenjs/core";
import { defineActor, onStart } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { Keys, useKeyboard } from "@gwenjs/input";
import { useHTML } from "@gwenjs/renderer-html";

/** The end screen: the coins of the run, and Enter to play again (sent once). */
export const Banner = defineActor((props: { coins: number }) => {
  const html = useHTML("hud", "banner");
  const keyboard = useKeyboard();
  let sent = false;
  onStart(() => {
    html.mount(
      '<div style="position:fixed;inset:0;display:grid;place-content:center;gap:12px;text-align:center;color:#fff">' +
        `<div data-win style="font-size:48px">You win · Coins ${props.coins}</div>` +
        '<div style="font-size:20px">Press Enter to play again</div></div>',
    );
  });
  onUpdate(() => {
    // `isJustPressed` sees a press shorter than one step, `isPressed` a key held since the level.
    if (sent || !(keyboard.isPressed(Keys.Enter) || keyboard.isJustPressed(Keys.Enter))) return;
    sent = true;
    emit("game:again");
  });
});
