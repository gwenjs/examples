import { defineActor, onStart, useEntityId, useSelf, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";
import { SIZE } from "../units";

const LEFT = 120;
const RIGHT = 420;
const SPEED = 100;

export const Enemy = defineActor(() => {
  const id = useEntityId();
  const transform = useTransform();
  const self = useSelf();
  const body = useKinematicBody();
  useBoxCollider({ w: SIZE, h: SIZE, group: Groups.enemy });
  const html = useHTML("world", String(id));
  let direction = -1;
  onStart(() => {
    html.mount(`<div data-enemy style="position:relative;left:${-SIZE / 2}px;top:${-SIZE / 2}px;` +
      `width:${SIZE}px;height:${SIZE}px;background:#c1121f"></div>`);
    html.syncWorldPosition(transform.world.x, transform.world.y);
    html.follow(id);
  });
  onUpdate(() => {
    const { x } = transform.world;
    if (x <= LEFT) direction = 1;
    else if (x >= RIGHT) direction = -1;
    body.setVelocity(SPEED * direction, 0);
  });
  return { squash: () => self.release() };
});
