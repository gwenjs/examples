import type { EntityId } from "@gwenjs/core";
import { use3DCamera } from "@gwenjs/camera3d";
import { defineActor } from "@gwenjs/core/actor";

// 5 m over the target and 9 m in front of it, on the axes of the world, and it looks at it.
export const Camera = defineActor((props: { target: EntityId }) => {
  const offset = { x: 0, y: 5, z: 9 };
  use3DCamera({ position: offset }).followThirdPerson(props.target, { offset, offsetSpace: "world", lookAt: props.target, lerp: 0.15 });
});
