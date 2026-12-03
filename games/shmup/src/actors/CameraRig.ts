import { defineActor, definePrefab } from "@gwenjs/core/actor";
import { use2DCamera } from "@gwenjs/camera2d";
import { HEIGHT, WIDTH } from "../constants";

export interface CameraRigApi {
  /** `intensity` from 0 to 1. */
  shake(intensity: number): void;
}

/** The 2D camera of the game scene, centred on the play field (so that the world layer maps 1 unit to 1 pixel). */
export const CameraRig = defineActor(definePrefab([]), (): CameraRigApi => {
  const camera = use2DCamera({ zoom: 1, position: { x: WIDTH / 2, y: HEIGHT / 2 } });
  return { shake: (intensity) => camera.shake(intensity) };
});
