import { defineActor } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics3d";
import { BoxGeometry, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";
import { BLOCK } from "../wall";
import { useBodyMesh } from "./body";

/** One colour per wall row, bottom to top. */
export const ROW_COLORS = [0xc4553a, 0xd98b2b, 0xe0c14a, 0x6fae6b];

/** A unit block of the wall. */
export const Block = defineActor((props: { row: number }) => {
  useDynamicBody({ mass: 1 });
  useBoxCollider({ w: BLOCK, h: BLOCK, d: BLOCK });
  useBodyMesh(new Mesh(new BoxGeometry(BLOCK, BLOCK, BLOCK), new MeshLambertMaterial({ color: ROW_COLORS[props.row] })));
  return { row: props.row };
});
