import { defineActor, useTransform3D } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { Keys, useKeyboard } from "@gwenjs/input";
import { useCapsuleCollider, useCharacterController } from "@gwenjs/physics3d";
import { useThree } from "@gwenjs/renderer-three";
import { CapsuleGeometry, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";

const SPEED = 4;
const GRAVITY = 20;
const RADIUS = 0.3;
const HEIGHT = 1; // between the two round ends: the hero is 1.6 m tall

export const Hero = defineActor(() => {
  const transform = useTransform3D();
  const { x, y, z } = transform.world;
  const keyboard = useKeyboard();
  const body = useCharacterController();
  useCapsuleCollider({ radius: RADIUS, height: HEIGHT });
  useThree().attach(new Mesh(new CapsuleGeometry(RADIUS, HEIGHT), new MeshLambertMaterial({ color: 0xff8c1a })));
  const axis = (plus: string, minus: string): number => Number(keyboard.isPressed(plus)) - Number(keyboard.isPressed(minus));
  let fall = 0;
  onUpdate((dt) => {
    fall = body.grounded ? 0 : fall - GRAVITY * dt;
    body.move({ x: SPEED * axis(Keys.ArrowRight, Keys.ArrowLeft), y: fall, z: SPEED * axis(Keys.ArrowDown, Keys.ArrowUp) }, dt);
    if (transform.world.y > -10) return;
    body.teleport(x, y, z); // it walked off the floor
    fall = 0;
  });
});
