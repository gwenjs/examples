import { onDestroy, useEntityId } from "@gwenjs/core/actor";
import { usePhysics3D } from "@gwenjs/physics3d";
import { useThree } from "@gwenjs/renderer-three";
import { Mesh, type Object3D } from "@gwenjs/renderer-three/three";

/**
 * Attaches `mesh` and puts it on the physics body of the actor, every frame.
 * physics3d does not write the body pose to a transform: the pose is read from the body snapshot.
 * The renderer only detaches the object when the actor is destroyed, so the geometry and material are freed here.
 */
export function useBodyMesh(mesh: Object3D): void {
  const id = useEntityId();
  const physics = usePhysics3D();
  useThree({
    pose: (object) => {
      const body = physics.getBodySnapshot(id);
      if (!body?.position || !body.rotation) return;
      object.position.set(body.position.x, body.position.y, body.position.z);
      object.quaternion.set(body.rotation.x, body.rotation.y, body.rotation.z, body.rotation.w);
    },
  }).attach(mesh);
  onDestroy(() => {
    mesh.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
    });
  });
}
