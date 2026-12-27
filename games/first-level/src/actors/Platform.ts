import { defineActor, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";

const WIDTH = 160;
const HEIGHT = 20;
const LEFT = -380;
const RIGHT = -180;
const SPEED = 80;

// It goes back and forth between LEFT and RIGHT and carries the hero. `oneWay`: the hero comes up through it.
export const Platform = defineActor(() => {
  const id = useEntityId();
  const transform = useTransform();
  const body = useKinematicBody({ fixedRotation: true });
  useBoxCollider({ w: WIDTH, h: HEIGHT, oneWay: true, group: Groups.ground });
  const html = useHTML("world", String(id));
  let direction = 1;
  onStart(() => {
    html.mount(`<div data-platform style="position:relative;left:${-WIDTH / 2}px;top:${-HEIGHT / 2}px;` +
      `width:${WIDTH}px;height:${HEIGHT}px;background:#e76f51"></div>`);
    html.syncWorldPosition(transform.world.x, transform.world.y);
    html.follow(id);
  });
  onUpdate(() => {
    const { x } = transform.world;
    if (x >= RIGHT) direction = -1;
    else if (x <= LEFT) direction = 1;
    body.setVelocity(SPEED * direction, 0);
  });
});
