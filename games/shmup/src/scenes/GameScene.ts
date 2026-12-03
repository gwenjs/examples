import { useActor, useActorPool } from "@gwenjs/core/actor";
import { defineScene, onEnter, onExit, useSystem } from "@gwenjs/core/scene";
import { Boss } from "../actors/Boss";
import { CameraRig } from "../actors/CameraRig";
import { Hud } from "../actors/Hud";
import { Ship } from "../actors/Ship";
import { BulletPool, EnemyBulletPool, EnemyPool } from "../pools";
import { resetRun } from "../state";
import { FeedbackSystem } from "../systems/FeedbackSystem";
import { WaveSystem } from "../systems/WaveSystem";

export const GameScene = defineScene("Game", () => {
  const ship = useActor(Ship);
  const boss = useActor(Boss);
  const hud = useActor(Hud);
  const camera = useActor(CameraRig);
  const bullets = useActorPool(BulletPool);
  const enemies = useActorPool(EnemyPool);
  const enemyBullets = useActorPool(EnemyBulletPool);
  useSystem(WaveSystem({ enemies, enemyBullets, boss }));
  useSystem(FeedbackSystem(camera));

  onEnter(() => {
    resetRun();
    camera.spawnOnce();
    hud.spawnOnce();
    ship.spawnOnce({ bullets });
  });
  // The pools are destroyed with the scene; the actors that are not pooled are despawned here.
  onExit(() => {
    ship.despawnAll();
    boss.despawnAll();
    hud.despawnAll();
    camera.despawnAll();
  });
});
