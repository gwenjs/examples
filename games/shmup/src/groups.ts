import { defineCollisions } from "@gwenjs/physics2d";

/** Who touches whom: the ship meets enemies and enemy bullets, a bullet of the ship meets enemies only. */
export const Groups = defineCollisions({
  ship: ["enemy", "enemyBullet"],
  enemy: ["ship", "bullet"],
  bullet: ["enemy"],
  enemyBullet: ["ship"],
});
