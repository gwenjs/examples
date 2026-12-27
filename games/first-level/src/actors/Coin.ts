import { defineActor, onStart, useEntityId, useSelf, useTransform } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { useBoxCollider } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";
import { Score } from "../store";

const SIZE = 30;

// A sensor: nothing stops the hero, the box only tells that it came in.
export const Coin = defineActor(() => {
  const id = useEntityId();
  const score = useStore(Score);
  const self = useSelf();
  const transform = useTransform();
  const html = useHTML("world", String(id));
  useBoxCollider({ w: SIZE, h: SIZE, sensor: true, group: Groups.coin }).onEnter(() => {
    score.coins += 1;
    self.release(); // gone: it cannot be taken twice
  });
  onStart(() => {
    html.mount(`<div data-coin style="position:relative;left:${-SIZE / 2}px;top:${-SIZE / 2}px;` +
      `width:${SIZE}px;height:${SIZE}px;border-radius:50%;background:#ffd166"></div>`);
    html.syncWorldPosition(transform.world.x, transform.world.y);
    html.follow(id);
  });
});
