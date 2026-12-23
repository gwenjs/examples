import { onEnable, useEntityId } from "@gwenjs/core/actor";
import { useKinematicBody, usePhysics2D } from "@gwenjs/physics2d";

export interface KinematicBoxOptions {
  /** Half of the size, in metres. */
  halfWidth: number;
  halfHeight: number;
  layer: string;
  mask: string[];
}

/**
 * A kinematic body with a solid box, for a pooled actor. The body follows the pool on its own and starts at the
 * place of each `acquire()`. Its collider does not come back with it: `onEnable` runs on each reuse, after the
 * one of `useKinematicBody()`, and adds it again.
 */
export function useKinematicBox({ halfWidth, halfHeight, layer, mask }: KinematicBoxOptions) {
  const id = useEntityId();
  const physics = usePhysics2D();
  const body = useKinematicBody();
  const collider = { layer, mask };
  const addCollider = () => physics.addBoxCollider(id, halfWidth, halfHeight, collider);
  addCollider();
  onEnable(addCollider);
  return body;
}
