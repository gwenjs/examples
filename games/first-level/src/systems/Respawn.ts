import { useActor } from "@gwenjs/core/actor";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { Hero } from "../actors/Hero";
import { START } from "../units";

// A hero at the start when there is none: at the first frame, and after a hit by an enemy.
export const Respawn = defineSystem("Respawn", () => {
  const hero = useActor(Hero);
  onUpdate(() => {
    if (hero.count() === 0) hero.spawn({ at: [START[0], START[1]] });
  });
});
