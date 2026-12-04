import { defineActor, definePrefab } from "@gwenjs/core/actor";
import { useBoxCollider, useStaticBody } from "@gwenjs/physics3d";
import { useThree } from "@gwenjs/renderer-three";
import { BoxGeometry, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";

const SIZE = 60;

/** A flat slab whose top face is y = 0. */
export const Ground = defineActor(definePrefab([]), () => {
  useStaticBody();
  useBoxCollider({ w: SIZE, h: 1, d: SIZE, offsetY: -0.5, restitution: 0.5 });
  const slab = new Mesh(new BoxGeometry(SIZE, 1, SIZE), new MeshLambertMaterial({ color: 0x2b3a4a }));
  // The offset stays on the mesh: the renderer poses a holder group and leaves the mesh's local transform alone.
  slab.position.set(0, -0.5, 0);
  useThree().attach(slab);
});
