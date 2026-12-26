import { defineCollisions } from "@gwenjs/physics2d";

/** Who touches whom: the hero stands on the ground, the blocks and the platforms do not touch each other. */
export const Groups = defineCollisions({ hero: ["ground"], ground: [] });
