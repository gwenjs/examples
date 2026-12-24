import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { BaseActor } from "../actors/Base";
import { HudActor } from "../actors/Hud";
import { PropActor } from "../actors/Prop";
import { UnitActor } from "../actors/Unit";
import { ENEMY_BASE, FIELD, PLAYER_BASE, unitProps, WORLD } from "../state";
import { BuildSystem } from "../systems/BuildSystem";
import { CameraSystem } from "../systems/CameraSystem";
import { CombatSystem } from "../systems/CombatSystem";
import { EnemyAISystem } from "../systems/EnemyAISystem";
import { HarvestSystem } from "../systems/HarvestSystem";
import { MovementSystem } from "../systems/MovementSystem";
import { ResultSystem } from "../systems/ResultSystem";
import { SelectionSystem } from "../systems/SelectionSystem";
import { SoundSystem } from "../systems/SoundSystem";

/** A small deterministic pseudo-random sequence: the decor is the same on every run. */
const decorAt = (i: number) => ({
  x: (i * 977) % WORLD.w,
  y: (i * 1531 + 211) % WORLD.h,
});

export const GameScene = defineScene("Game", () => {
  const units = useActor(UnitActor);
  const bases = useActor(BaseActor);
  const props = useActor(PropActor);
  const hud = useActor(HudActor);
  useSystem(CameraSystem());
  useSystem(SelectionSystem());
  useSystem(BuildSystem(units));
  useSystem(EnemyAISystem());
  useSystem(HarvestSystem());
  useSystem(MovementSystem());
  useSystem(CombatSystem());
  useSystem(ResultSystem(units, bases));
  useSystem(SoundSystem());

  onEnter(() => {
    hud.spawnOnce();
    props.spawn({ layer: "ground", html: '<div class="rts-ground" data-rts-ground></div>' }, { at: [0, 0] });
    for (let i = 0; i < 80; i += 1) {
      const { x, y } = decorAt(i);
      props.spawn({ layer: "ground", html: '<div class="rts-dune"></div>' }, { at: [x, y] });
    }
    props.spawn({ layer: "ground", html: '<div class="rts-field" data-rts-field></div>' }, { at: [FIELD.x, FIELD.y] });
    bases.spawn({ x: PLAYER_BASE.x, y: PLAYER_BASE.y, side: 0, hp: 500, max: 500 });
    bases.spawn({ x: ENEMY_BASE.x, y: ENEMY_BASE.y, side: 1, hp: 400, max: 400 });
    for (let i = 0; i < 3; i += 1) units.spawn(unitProps("harvester", 0, 150 + i * 50, 480));
    for (let i = 0; i < 2; i += 1) units.spawn(unitProps("fighter", 0, 420 + i * 50, 560));
  });
});
