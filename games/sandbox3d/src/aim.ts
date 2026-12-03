import { VIEW } from "./state";

export interface Throw {
  origin: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
}

const SPEED = 32;
const GRAVITY = 9.81;

type Vec = [number, number, number];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec): Vec => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** Where the orbit puts the camera for `angle`: same formula as camera3d's orbit frame (see Frictions). */
export function cameraAt(angle: number): Vec {
  const { target, radius, elevation } = VIEW;
  return [
    target.x + radius * Math.sin(angle) * Math.cos(elevation),
    target.y + radius * Math.sin(elevation),
    target.z + radius * Math.cos(angle) * Math.cos(elevation),
  ];
}

/**
 * A click as a throw. `nx`, `ny` are the pointer in -1..1 (right and up are positive), `aspect` is width / height.
 * The ball leaves 2 m in front of the camera along the clicked ray, lifted a little to cancel the fall on the way.
 */
export function aim(nx: number, ny: number, aspect: number, angle: number): Throw {
  const eye = cameraAt(angle);
  const forward = norm(sub([VIEW.target.x, VIEW.target.y, VIEW.target.z], eye));
  const right = norm(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const half = Math.tan(VIEW.fov / 2);
  const dir = norm([
    forward[0] + right[0] * nx * half * aspect + up[0] * ny * half,
    forward[1] + right[1] * nx * half * aspect + up[1] * ny * half,
    forward[2] + right[2] * nx * half * aspect + up[2] * ny * half,
  ]);
  const flight = VIEW.radius / SPEED;
  return {
    origin: { x: eye[0] + dir[0] * 2, y: eye[1] + dir[1] * 2, z: eye[2] + dir[2] * 2 },
    velocity: { x: dir[0] * SPEED, y: dir[1] * SPEED + 0.5 * GRAVITY * flight, z: dir[2] * SPEED },
  };
}
