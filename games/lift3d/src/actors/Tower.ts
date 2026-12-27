import { defineActor, useTransform3D } from "@gwenjs/core/actor";

// The parent of the lift: nothing to see, only a pose. The scene moves it and scales it, a quarter turn about y is here:
// the `rotation` of a place turns about z.
export const Tower = defineActor(() => {
  useTransform3D().setRotation(0, Math.SQRT1_2, 0, Math.SQRT1_2);
});
