import { defineActor, definePrefab } from "@gwenjs/core/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics3d";
import { BoxGeometry, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";
import { BLOCK, type Cell } from "../wall";
import { useBodyMesh } from "./body";

/** One colour per wall row, bottom to top. */
export const ROW_COLORS = [0xc4553a, 0xd98b2b, 0xe0c14a, 0x6fae6b];

const BlockPrefab = definePrefab([], {
  init: ({ x, y, z }: Pick<Cell, "x" | "y" | "z">, set) => set.at3d(x, y, z),
});

/** A unit block of the wall. */
export const Block = defineActor(BlockPrefab, (props: Cell) => {
  useDynamicBody({ mass: 1 });
  useBoxCollider({ w: BLOCK, h: BLOCK, d: BLOCK });
  useBodyMesh(new Mesh(new BoxGeometry(BLOCK, BLOCK, BLOCK), new MeshLambertMaterial({ color: ROW_COLORS[props.row] })));
  return { row: props.row };
});
