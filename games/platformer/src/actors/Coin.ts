import { emit } from "@gwenjs/core";
import { defineActor, definePrefab, onStart, useActor, useEntityId } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { beep } from "../audio";
import { Player } from "./Player";

const COIN =
  '<svg width="30" height="30" viewBox="0 0 30 30">' +
  '<circle cx="15" cy="15" r="13" fill="#ffd166" stroke="#ef8354" stroke-width="3"/>' +
  '<rect x="13" y="8" width="4" height="14" rx="2" fill="#ef8354"/></svg>';

/** A coin: taken when the player's box overlaps it. */
export const Coin = defineActor(definePrefab([]), (props: { x: number; y: number }) => {
  const id = useEntityId();
  const player = useActor(Player);
  const html = useHTML("world", String(id));
  let taken = false;
  onStart(() => {
    html.mount(`<div data-coin style="position:relative;left:-15px;top:-15px;width:30px;height:30px">${COIN}</div>`);
    html.follow(id);
  });
  onUpdate(() => {
    const at = player.get()?.position();
    if (!at || taken) return;
    if (Math.abs(at.x - props.x) < 0.75 && Math.abs(at.y - props.y) < 0.85) {
      taken = true;
      html.setVisible(false);
      beep(900, 90);
      emit("coin:collect");
    }
  });
});
