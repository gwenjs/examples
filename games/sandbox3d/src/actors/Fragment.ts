import { defineActor, definePrefab, onDestroy, onStart, useEntityId } from "@gwenjs/core/actor";
import { useConvexCollider, useDynamicBody } from "@gwenjs/physics3d";
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial } from "@gwenjs/renderer-three/three";
import type { Shard } from "../fracture";
import type { SandboxState } from "../state";
import { useBodyMesh } from "./body";
import { ROW_COLORS } from "./Block";

export interface FragmentProps {
  state: SandboxState;
  shard: Shard;
  /** Wall row of the block it came from: gives the colour. */
  row: number;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
  velocity: { x: number; y: number; z: number };
}

const FragmentPrefab = definePrefab([], {
  init: ({ position, rotation }: Pick<FragmentProps, "position" | "rotation">, set) =>
    set.at3d(position.x, position.y, position.z, rotation),
});

/** One piece of a broken block. The body sits on the block centre, the shard keeps its block-local corners. */
export const Fragment = defineActor(FragmentPrefab, (props: FragmentProps) => {
  const id = useEntityId();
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
  onStart(() => props.state.fragmentIds.add(id));
  onDestroy(() => props.state.fragmentIds.delete(id));
});
