import { emit } from "@gwenjs/core";
import { useStore } from "@gwenjs/core/store";
import { defineActor, onStart, useActor, useEntityId } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { beep } from "../audio";
import { Run } from "../store";
import { PX } from "../units";
import { Player } from "./Player";

/** The pole is 3.5 m high: a jump that passes it counts. */
const FLAG =
  '<svg width="50" height="175" viewBox="0 0 50 175">' +
  '<rect x="10" y="4" width="5" height="171" rx="2" fill="#dad7cd"/>' +
  '<path d="M15 8 L46 22 L15 38 Z" fill="#e63946"/>' +
  '<circle cx="12.5" cy="6" r="6" fill="#ffd166"/></svg>';

/** The goal: touching it completes the level. */
export const Flag = defineActor((props: { x: number; y: number }) => {
  const id = useEntityId();
  const player = useActor(Player);
  const run = useStore(Run);
  const html = useHTML("world", String(id));
  let reached = false;
  onStart(() => {
    html.mount(`<div data-flag style="position:relative;left:-12px;top:-87px;width:50px;height:175px">${FLAG}</div>`);
    html.follow(id);
  });
  onUpdate(() => {
    const at = player.get()?.position();
    if (!at || reached) return;
    if (Math.abs(at.x - props.x) < 0.75 * PX && Math.abs(at.y - props.y) < 2.25 * PX) {
      reached = true;
      beep(660, 120);
      beep(990, 240);
      emit("level:complete", run.coins);
    }
  });
});
