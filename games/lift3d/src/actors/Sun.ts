import { defineActor } from "@gwenjs/core/actor";
import { useThree } from "@gwenjs/renderer-three";
import { AmbientLight, DirectionalLight, Group } from "@gwenjs/renderer-three/three";

export const Sun = defineActor(() => {
  const sun = new DirectionalLight(0xffffff, 2.5);
  sun.position.set(3, 10, 6);
  useThree().attach(new Group().add(sun, new AmbientLight(0xffffff, 1.2)));
});
