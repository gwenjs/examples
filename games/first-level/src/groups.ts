import { defineCollisions } from "@gwenjs/physics2d";

// Who touches whom: the hero stands on the ground, meets the enemy and takes the coin.
export const Groups = defineCollisions({ hero: ["ground", "enemy", "coin"], enemy: ["ground"], ground: [], coin: [] });
