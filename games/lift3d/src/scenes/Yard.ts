import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { Camera } from "../actors/Camera";
import { Floor } from "../actors/Floor";
import { Hero } from "../actors/Hero";
import { Lift } from "../actors/Lift";
import { Sun } from "../actors/Sun";
import { Tower } from "../actors/Tower";

export const Yard = defineScene("Yard", () => {
  const sun = useActor(Sun);
  const floor = useActor(Floor);
  const tower = useActor(Tower);
  const lift = useActor(Lift);
  const hero = useActor(Hero);
  const camera = useActor(Camera);
  onEnter(() => {
    sun.spawn();
    floor.spawn({ at: [0, -0.5, 0] });
    const parent = { entityId: tower.spawn({ at: [1, 1, 4], scale: 2 }) };
    lift.spawn({ at: [2, -0.4, 1.5], parent });
    camera.spawn({ target: hero.spawn({ at: [0, 0.85, 0] }) });
  });
});
