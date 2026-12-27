import { defineActor, onStart, useActorLookup, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { Keys, useKeyboard } from "@gwenjs/input";
import { useBoxCollider, useCharacterController } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { Groups } from "../groups";
import { GRAVITY, SIZE, START } from "../units";
import { Enemy } from "./Enemy";

const RUN = 240;
const JUMP = 600; // px/s: with GRAVITY, a jump goes 120 px up

export const Hero = defineActor(() => {
  const id = useEntityId();
  const transform = useTransform();
  const keyboard = useKeyboard();
  const enemies = useActorLookup(Enemy);
  const body = useCharacterController({ stepHeight: 0, snapToGround: 0 });
  useBoxCollider({ w: SIZE, h: SIZE, group: Groups.hero });
  let speedY = 0;
  // The hero is told of every solid body it meets, the floor too: only an enemy matters here.
  body.onMeet((other, contact) => {
    const enemy = enemies.get(other);
    if (!enemy) return;
    if (contact.normalY < -0.7) enemy.squash();
    else {
      body.teleport(START[0], START[1]);
      speedY = 0;
    }
  });
  const html = useHTML("world", String(id));
  onStart(() => {
    html.mount(`<div data-hero style="position:relative;left:${-SIZE / 2}px;top:${-SIZE / 2}px;` +
      `width:${SIZE}px;height:${SIZE}px;background:#2a9d8f"></div>`);
    // `follow` writes the place one frame later: until then the element would be at (0, 0).
    html.syncWorldPosition(transform.world.x, transform.world.y);
    html.follow(id);
  });
  onUpdate((dt) => {
    const run = Number(keyboard.isPressed(Keys.ArrowRight)) - Number(keyboard.isPressed(Keys.ArrowLeft));
    // A press shorter than one step is `isJustPressed` only, at the next step.
    const jump = [Keys.Space, Keys.ArrowUp].some((key) => keyboard.isPressed(key) || keyboard.isJustPressed(key));
    if (body.grounded) speedY = jump ? -JUMP : 0;
    else speedY += GRAVITY * dt;
    body.move({ x: run * RUN, y: speedY }, dt);
  });
});
