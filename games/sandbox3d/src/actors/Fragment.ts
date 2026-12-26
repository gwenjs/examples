import { defineActor, useTransform3D } from "@gwenjs/core/actor";
import { useConvexCollider, useDynamicBody } from "@gwenjs/physics3d";
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";
import type { Shard } from "../fracture";
import { useBodyMesh } from "./body";
import { ROW_COLORS } from "./Block";

export interface FragmentProps {
  shard: Shard;
  /** Wall row of the block it came from: gives the colour. */
  row: number;
  rotation: { x: number; y: number; z: number; w: number };
  velocity: { x: number; y: number; z: number };
}

/** One piece of a broken block. The body sits on the block centre, the shard keeps its block-local corners. */
export const Fragment = defineActor((props: FragmentProps) => {
  // `at` has no rotation. The body starts at the pose of the node, read when the factory ends: set it before.
  const { x, y, z, w } = props.rotation;
  useTransform3D().setRotation(x, y, z, w);
  useDynamicBody({
    // Same density as the block (mass 1 for 1 m3), but never a feather.
    mass: Math.max(0.05, props.shard.volume),
    initialLinearVelocity: props.velocity,
  });
  useConvexCollider({ vertices: props.shard.vertices });

  // Not indexed, so that each face is flat shaded.
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(props.shard.vertices, 3));
  geometry.setIndex(Array.from(props.shard.indices));
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  geometry.dispose();
  useBodyMesh(new Mesh(flat, new MeshLambertMaterial({ color: ROW_COLORS[props.row] })));
});
