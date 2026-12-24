import { useActor, useActorPool } from "@gwenjs/core/actor";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { Boss } from "../actors/Boss";
import { CameraRig } from "../actors/CameraRig";
import { Hud } from "../actors/Hud";
import { Ship } from "../actors/Ship";
import { BulletPool } from "../actors/Bullet";
import { EnemyPool } from "../actors/Enemy";
import { EnemyBulletPool } from "../actors/EnemyBullet";
import { resetRun } from "../state";
import { FeedbackSystem } from "../systems/FeedbackSystem";
import { WaveSystem } from "../systems/WaveSystem";

export const GameScene = defineScene("Game", () => {
  const ship = useActor(Ship);
  const boss = useActor(Boss);
  const hud = useActor(Hud);
  const camera = useActor(CameraRig);
  // The actors ask for their own pool: the scene installs the three, and gives the enemy pool to the director.
  useActorPool(BulletPool);
  useActorPool(EnemyBulletPool);
  const enemies = useActorPool(EnemyPool);
  useSystem(WaveSystem({ enemies, boss }));
  useSystem(FeedbackSystem(camera));

  onEnter(() => {
    resetRun();
    camera.spawnOnce();
    hud.spawnOnce();
    ship.spawnOnce();
  });
});
