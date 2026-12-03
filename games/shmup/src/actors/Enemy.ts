import { defineActor, definePrefab, onDestroy, onRelease, onReset, onStart, useEntityId } from "@gwenjs/core/actor";
import type { ActorPool } from "@gwenjs/core/actor";
import { emit } from "@gwenjs/core";
import { onUpdate } from "@gwenjs/core/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { HEIGHT, PPM } from "../constants";
import { CENTERED, shape } from "../dom";
import { hostiles, type Hostile } from "../registry";
import { state } from "../state";
import type { EnemyBulletProps } from "./EnemyBullet";

export type EnemyKind = "straight" | "zigzag" | "shooter";

export interface EnemyProps {
  x: number;
  kind: EnemyKind;
  hp: number;
  points: number;
  /** Pixels per second, going down. */
  speed: number;
  pool: ActorPool<EnemyProps, void>;
  bullets: ActorPool<EnemyBulletProps, void>;
}

const HALF = 16;
const START_Y = -24;
const COLORS: Record<EnemyKind, string> = { straight: "#7bdff2", zigzag: "#b2f7ef", shooter: "#f7a8b8" };
/** A shooter fires straight down every this many seconds. */
const FIRE_EVERY = 1.4;
const ENEMY_BULLET_SPEED = 260;

/**
 * An enemy, taken from a pool. Kinematic body (moved by hand, no force) with a solid collider:
 * the ship's sensor and the ship's bullets overlap it. It dies at once on a crash, after `hp` hits otherwise.
 */
export const Enemy = defineActor(definePrefab([]), (props: EnemyProps) => {
  const id = useEntityId();
  const html = useHTML("world", String(id));
  const physics = usePhysics2D();
  let current = props;
  let alive = false;
  let hp = 0;
  let age = 0;
  let sinceShot = 0;
  let x = 0;
  let y = 0;

  function place(next: EnemyProps): void {
    current = next;
    alive = true;
    hp = next.hp;
    age = 0;
    sinceShot = 0;
    x = next.x;
    y = START_Y;
    physics.addRigidBody(id, "kinematic", x / PPM, y / PPM);
    physics.addBoxCollider(id, HALF / PPM, HALF / PPM, { layer: "enemy", mask: ["bullet", "ship"] });
    html.syncWorldPosition(x, y);
    html.setVisible(true);
    hostiles.set(id, hostile);
  }

  function retire(): void {
    if (!alive) return;
    alive = false;
    hostiles.delete(id);
    current.pool.release(id);
  }

  const hostile: Hostile = {
    get alive() {
      return alive;
    },
    damage(amount) {
      hp -= amount;
      emit("fx:enemyHit");
      if (hp > 0) return;
      state.score += current.points;
      retire();
    },
    crash() {
      emit("fx:enemyHit");
      retire();
    },
  };

  function mountShape(kind: EnemyKind): void {
    html.mount(
      shape(
        `${CENTERED}width:${HALF * 2}px;height:${HALF * 2}px;background:${COLORS[kind]};clip-path:polygon(50% 100%,0 20%,25% 0,75% 0,100% 20%)`,
        { "data-enemy": kind },
      ),
    );
  }

  onStart(() => {
    mountShape(props.kind);
    place(props);
  });
  onReset((next: EnemyProps) => {
    mountShape(next.kind);
    place(next);
  });
  onRelease(() => {
    alive = false;
    hostiles.delete(id);
    physics.removeBody(id);
    html.setVisible(false);
  });
  onDestroy(() => {
    hostiles.delete(id);
    physics.removeBody(id);
  });

  onUpdate((dt) => {
    if (!alive) return;
    age += dt;
    y += current.speed * dt;
    // Deterministic paths: a function of the age of the enemy, never of a random number.
    x = current.kind === "zigzag" ? current.x + 110 * Math.sin(age * 2.2) : current.x;
    if (current.kind === "shooter") {
      sinceShot += dt;
      if (sinceShot >= FIRE_EVERY && y > 0) {
        sinceShot = 0;
        current.bullets.acquire({ x, y: y + HALF, vx: 0, vy: ENEMY_BULLET_SPEED, pool: current.bullets });
      }
    }
    physics.setKinematicPosition(id, x / PPM, y / PPM);
    html.syncWorldPosition(x, y);
    if (y > HEIGHT + HALF * 2) retire();
  });
});
