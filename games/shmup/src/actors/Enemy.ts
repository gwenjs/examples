import { defineActor, definePrefab, onDestroy, onRelease, onReset, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import type { ActorPool } from "@gwenjs/core/actor";
import { emit } from "@gwenjs/core";
import { onUpdate } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { HEIGHT, PPM } from "../constants";
import { CENTERED, shape } from "../dom";
import { useKinematicBox } from "../kinematic-box";
import { hostiles, type Hostile } from "../registry";
import { state } from "../state";
import type { EnemyBulletProps } from "./EnemyBullet";

export type EnemyKind = "straight" | "zigzag" | "shooter";

/** An enemy starts at the place given to `pool.acquire(props, place)`, in metres. */
export interface EnemyProps {
  kind: EnemyKind;
  hp: number;
  points: number;
  /** Pixels per second, going down. */
  speed: number;
  pool: ActorPool<EnemyProps, void>;
  bullets: ActorPool<EnemyBulletProps, void>;
}

const HALF = 16;
/** Where an enemy starts, in pixels: just above the play field. */
export const ENEMY_START_Y = -24;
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
  const transform = useTransform();
  const body = useKinematicBox({ halfWidth: HALF / PPM, halfHeight: HALF / PPM, layer: "enemy", mask: ["bullet", "ship"] });
  // Read one by one, never the props object itself: the wave director changes it for the next enemy.
  let { kind, points, speed, pool, bullets } = props;
  let alive = false;
  let hp = 0;
  let age = 0;
  let sinceShot = 0;
  /** The column the enemy started in: a zigzag sways around it. */
  let column = 0;
  let x = 0;
  let y = 0;
  const shot: EnemyBulletProps = { vx: 0, vy: ENEMY_BULLET_SPEED, pool: bullets };
  const muzzle: [number, number] = [0, 0];
  const shotPlace = { at: muzzle };

  /** The start of a life. The transform already holds the place of the `acquire()`. */
  function begin(next: EnemyProps): void {
    ({ kind, hp, points, speed, pool, bullets } = next);
    shot.pool = bullets;
    alive = true;
    age = 0;
    sinceShot = 0;
    column = transform.world.x * PPM;
    x = column;
    y = transform.world.y * PPM;
    mountShape();
    html.syncWorldPosition(x, y);
    html.setVisible(true);
    hostiles.set(id, hostile);
  }

  function retire(): void {
    if (!alive) return;
    alive = false;
    hostiles.delete(id);
    pool.release(id);
  }

  const hostile: Hostile = {
    get alive() {
      return alive;
    },
    damage(amount) {
      hp -= amount;
      emit("fx:enemyHit");
      if (hp > 0) return;
      state.score += points;
      retire();
    },
    crash() {
      emit("fx:enemyHit");
      retire();
    },
  };

  function mountShape(): void {
    html.mount(
      shape(
        `${CENTERED}width:${HALF * 2}px;height:${HALF * 2}px;background:${COLORS[kind]};clip-path:polygon(50% 100%,0 20%,25% 0,75% 0,100% 20%)`,
        { "data-enemy": kind },
      ),
    );
  }

  onStart(() => begin(props));
  onReset(begin);
  onRelease(() => {
    alive = false;
    hostiles.delete(id);
    html.setVisible(false);
  });
  onDestroy(() => hostiles.delete(id));

  onUpdate((dt) => {
    if (!alive) return;
    age += dt;
    y += speed * dt;
    // Deterministic paths: a function of the age of the enemy, never of a random number.
    x = kind === "zigzag" ? column + 110 * Math.sin(age * 2.2) : column;
    if (kind === "shooter") {
      sinceShot += dt;
      if (sinceShot >= FIRE_EVERY && y > 0) {
        sinceShot = 0;
        muzzle[0] = x / PPM;
        muzzle[1] = (y + HALF) / PPM;
        bullets.acquire(shot, shotPlace);
      }
    }
    body.moveTo(x / PPM, y / PPM);
    html.syncWorldPosition(x, y);
    if (y > HEIGHT + HALF * 2) retire();
  });
});
