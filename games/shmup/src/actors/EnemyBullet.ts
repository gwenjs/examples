import { defineActor, definePrefab, onDestroy, onRelease, onReset, onStart, useEntityId } from "@gwenjs/core/actor";
import type { ActorPool } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { HEIGHT, PPM, WIDTH } from "../constants";
import { CENTERED, shape } from "../dom";
import { hostiles, type Hostile } from "../registry";

export interface EnemyBulletProps {
  x: number;
  y: number;
  /** Pixels per second. */
  vx: number;
  vy: number;
  pool: ActorPool<EnemyBulletProps, void>;
}

const RADIUS = 6;

/** A shot of an enemy or of the boss, taken from a pool. Kinematic body, moved by hand. */
export const EnemyBullet = defineActor(definePrefab([]), (props: EnemyBulletProps) => {
  const id = useEntityId();
  const html = useHTML("world", String(id));
  const physics = usePhysics2D();
  let current = props;
  let alive = false;
  let x = 0;
  let y = 0;

  function place(next: EnemyBulletProps): void {
    current = next;
    alive = true;
    x = next.x;
    y = next.y;
    physics.addRigidBody(id, "kinematic", x / PPM, y / PPM);
    physics.addBoxCollider(id, RADIUS / PPM, RADIUS / PPM, { layer: "enemyBullet", mask: ["ship"] });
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
    damage() {
      // Player bullets do not meet enemy bullets (collision layers), nothing to do.
    },
    crash: retire,
  };

  onStart(() => {
    html.mount(
      shape(`${CENTERED}width:${RADIUS * 2}px;height:${RADIUS * 2}px;border-radius:50%;background:#ff5d73;box-shadow:0 0 10px #ff2f55`, {
        "data-enemy-bullet": "",
      }),
    );
    place(props);
  });
  onReset(place);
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
    x += current.vx * dt;
    y += current.vy * dt;
    physics.setKinematicPosition(id, x / PPM, y / PPM);
    html.syncWorldPosition(x, y);
    if (y > HEIGHT + 20 || y < -20 || x < -20 || x > WIDTH + 20) retire();
  });
});
