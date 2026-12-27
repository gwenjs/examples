import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider } from "@gwenjs/physics3d";
import { useThree } from "@gwenjs/renderer-three";
import { BoxGeometry, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";

const SIZE = 16;

// A collider with no body is fixed. Spawned half a metre down: the top of the floor is y = 0.
export const Floor = defineActor(() => {
  useBoxCollider({ w: SIZE, h: 1, d: SIZE });
  useThree().attach(new Mesh(new BoxGeometry(SIZE, 1, SIZE), new MeshLambertMaterial({ color: 0x4b5b52 })));
});
