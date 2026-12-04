import { defineActor, definePrefab, onDestroy, onStart, useEntityId } from "@gwenjs/core/actor";
import { useDynamicBody, useSphereCollider } from "@gwenjs/physics3d";
import { Mesh, MeshLambertMaterial, SphereGeometry } from "@gwenjs/renderer-three/three";
import type { Throw } from "../aim";
import type { SandboxState } from "../state";
import { useBodyMesh } from "./body";

export const BALL_RADIUS = 0.45;

/** The thrown ball: heavy, fast, continuous collision so that it never tunnels through a block. */
export const Ball = defineActor(definePrefab([]), (props: Throw & { state: SandboxState }) => {
  const id = useEntityId();
  useDynamicBody({
    mass: 12,
    ccdEnabled: true,
    initialPosition: props.origin,
    initialLinearVelocity: props.velocity,
  });
  useSphereCollider({ radius: BALL_RADIUS, restitution: 0.7 });
  useBodyMesh(new Mesh(new SphereGeometry(BALL_RADIUS, 20, 14), new MeshLambertMaterial({ color: 0xf2f2f2 })));
  onStart(() => props.state.balls.set(id, id));
  onDestroy(() => props.state.balls.delete(id));
});
