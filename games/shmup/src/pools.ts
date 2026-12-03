import { defineActorPool } from "@gwenjs/core/actor";
import { Bullet } from "./actors/Bullet";
import { Enemy } from "./actors/Enemy";
import { EnemyBullet } from "./actors/EnemyBullet";

// Sized above the peak of a normal run (the pool throws when it is full).
export const BulletPool = defineActorPool(Bullet, { size: 48 });
export const EnemyPool = defineActorPool(Enemy, { size: 16 });
export const EnemyBulletPool = defineActorPool(EnemyBullet, { size: 48 });
