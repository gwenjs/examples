import { useHook } from "@gwenjs/core";
import { useSound } from "@gwenjs/audio";
import type { ActorHandle } from "@gwenjs/core/actor";
import { defineSystem } from "@gwenjs/core/system";
import type { CameraRigApi } from "../actors/CameraRig";
import { createSfx } from "../sfx";

/** What the player sees and hears: the sound effects (generated) and the camera shake, driven by the `fx:*` events. */
export const FeedbackSystem = defineSystem("FeedbackSystem", (camera: ActorHandle<void, CameraRigApi>) => {
  const sfx = createSfx();
  const shoot = useSound(sfx.shoot, { bus: "sfx" });
  const enemyHit = useSound(sfx.enemyHit, { bus: "sfx" });
  const shipHit = useSound(sfx.shipHit, { bus: "sfx" });
  const boss = useSound(sfx.boss, { bus: "sfx" });

  useHook("fx:shoot", () => shoot.play());
  useHook("fx:enemyHit", () => enemyHit.play());
  useHook("fx:shipHit", () => {
    shipHit.play();
    camera.get()?.shake(0.6);
  });
  useHook("fx:boss", () => {
    boss.play();
    camera.get()?.shake(1);
  });
});
