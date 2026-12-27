import { defineActor, onStart, useActorLookup, useEntityId, useSelf, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { Keys, useKeyboard } from "@gwenjs/input";
import { useBoxCollider, useCharacterController } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";
import { GRAVITY, SIZE } from "../units";
import { Enemy } from "./Enemy";

const RUN = 240;
const JUMP = 600; // px/s: with GRAVITY, a jump goes 120 px up

export const Hero = defineActor(() => {
  const id = useEntityId();
  const self = useSelf();
  const transform = useTransform();
  const keyboard = useKeyboard();
  const enemies = useActorLookup(Enemy);
  const body = useCharacterController({ stepHeight: 0, snapToGround: 0 });
  useBoxCollider({ w: SIZE, h: SIZE, group: Groups.hero });
  // The sides of the hero: no event comes from a solid enemy, and the hero stops just before it: a sensor, 4 px wider on each side, sees it.
  const sides = useBoxCollider({ w: SIZE + 8, h: SIZE / 2, sensor: true, group: Groups.heroSides });
  // Gone, and `Respawn` puts a new hero at the start: the controller has no `teleport` (see Frictions).
  sides.onEnter(() => self.release());
  const html = useHTML("world", String(id));
  let speedY = 0;
  onStart(() => {
    html.mount(`<div data-hero style="position:relative;left:${-SIZE / 2}px;top:${-SIZE / 2}px;` +
      `width:${SIZE}px;height:${SIZE}px;background:#2a9d8f"></div>`);
    // `follow` writes the place one frame later: until then the element would be at (0, 0).
    html.syncWorldPosition(transform.world.x, transform.world.y);
    html.follow(id);
  });
  onUpdate((dt) => {
    if (body.groundEntity !== null) enemies.get(body.groundEntity)?.squash();
    const run = Number(keyboard.isPressed(Keys.ArrowRight)) - Number(keyboard.isPressed(Keys.ArrowLeft));
    const jump = keyboard.isPressed(Keys.Space) || keyboard.isPressed(Keys.ArrowUp);
    if (body.grounded) speedY = jump ? -JUMP : 0;
    else speedY += GRAVITY * dt;
    body.move({ x: run * RUN, y: speedY }, dt);
  });
});
