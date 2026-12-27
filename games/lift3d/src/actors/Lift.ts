import { defineActor, useTransform3D } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useBoxCollider, useKinematicBody } from "@gwenjs/physics3d";
import { useThree } from "@gwenjs/renderer-three";
import { BoxGeometry, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";

const RISE = 3; // metres
const TURN = Math.PI / 2;
const TRIP = 10; // seconds: 3 at the bottom, 2 up, 3 at the top, 2 down

export const Lift = defineActor(() => {
  // The start, in the world: the pose of the parent is in it.
  const { x, y, z, qy, qw, scaleX: scale } = useTransform3D().world;
  const startYaw = 2 * Math.atan2(qy, qw);
  const body = useKinematicBody();
  // A mesh takes the scale of the parent, a collider does not (see Frictions).
  useBoxCollider({ w: 1.5 * scale, h: 0.1 * scale, d: scale });
  useThree().attach(new Mesh(new BoxGeometry(1.5, 0.1, 1), new MeshLambertMaterial({ color: 0x2f6bff })));
  let time = 0;
  onUpdate((dt) => {
    time = (time + dt) % TRIP;
    // 0 at the bottom, 1 at the top.
    const share = Math.min(1, Math.max(0, (3.5 - Math.abs(time - TRIP / 2)) / 2));
    const half = (startYaw + share * TURN) / 2;
    body.moveTo(x, y + share * RISE, z, 0, Math.sin(half), 0, Math.cos(half));
  });
});
