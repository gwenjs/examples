import { defineActor, definePrefab } from "@gwenjs/core/actor";
import { use3DCamera } from "@gwenjs/camera3d";
import { useThree } from "@gwenjs/renderer-three";
import { AmbientLight, DirectionalLight, Group } from "@gwenjs/renderer-three/three";
import { cameraAt } from "../aim";
import { VIEW } from "../state";

/** The lights and the camera. The public API turns the orbit on and off. */
export const Stage = defineActor(definePrefab([]), () => {
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(6, 12, 9);
  // One object per actor: the two lights go in one group.
  const lights = new Group();
  lights.add(sun, new AmbientLight(0x8fa3b8, 1.4));
  useThree().attach(lights);

  const [x, y, z] = cameraAt(0);
  const camera = use3DCamera({
    position: { x, y, z },
    projection: { type: "perspective", fov: VIEW.fov, near: 0.1, far: 200 },
  });
  const orbit = (autoRotate: boolean): void =>
    camera.orbit({ target: VIEW.target, radius: VIEW.radius, elevation: VIEW.elevation, speed: VIEW.speed, autoRotate });
  orbit(false);

  return { orbit };
});
