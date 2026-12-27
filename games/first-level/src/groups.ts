import { defineCollisions } from "@gwenjs/physics2d";

// Who touches whom: the hero stands on the ground, meets the enemy and takes the coin. `heroSides` is its sensor for the enemy.
export const Groups = defineCollisions({ hero: ["ground", "enemy", "coin"], heroSides: ["enemy"], enemy: ["ground"], ground: [], coin: [] });
