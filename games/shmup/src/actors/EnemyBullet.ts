import { defineActor, defineActorPool, onDestroy, onRelease, onReset, onStart, useEntityId, useSelf, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { HEIGHT, PPM, WIDTH } from "../constants";
import { CENTERED, shape } from "../dom";
import { useKinematicBox } from "../kinematic-box";
import { hostiles, type Hostile } from "../registry";

/** A shot starts at the place given to `pool.acquire(props, place)`, in metres. */
export interface EnemyBulletProps {
  /** Pixels per second. */
  vx: number;
  vy: number;
}

const RADIUS = 6;

/** A shot of an enemy or of the boss, taken from a pool. Kinematic body, moved by hand. */
export const EnemyBullet = defineActor((props: EnemyBulletProps) => {
  const id = useEntityId();
  const self = useSelf();
  const html = useHTML("world", String(id));
  const transform = useTransform();
  const body = useKinematicBox({ halfWidth: RADIUS / PPM, halfHeight: RADIUS / PPM, layer: "enemyBullet", mask: ["ship"] });
  // Read one by one, never the props object itself: the shooter changes it for its next shot.
  let { vx, vy } = props;
  let alive = false;
  let x = 0;
  let y = 0;

  /** The start of a life. The transform already holds the place of the `acquire()`. */
  function begin(next: EnemyBulletProps): void {
    ({ vx, vy } = next);
    alive = true;
    x = transform.world.x * PPM;
    y = transform.world.y * PPM;
    html.syncWorldPosition(x, y);
    html.setVisible(true);
    hostiles.set(id, hostile);
  }

  function retire(): void {
    if (!alive) return;
    alive = false;
    hostiles.delete(id);
    self.release();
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
    begin(props);
  });
  onReset(begin);
  onRelease(() => {
    alive = false;
    hostiles.delete(id);
    html.setVisible(false);
  });
  onDestroy(() => hostiles.delete(id));

  onUpdate((dt) => {
    if (!alive) return;
    x += vx * dt;
    y += vy * dt;
    body.moveTo(x / PPM, y / PPM);
    html.syncWorldPosition(x, y);
    if (y > HEIGHT + 20 || y < -20 || x < -20 || x > WIDTH + 20) retire();
  });
});

// Sized above the peak of a normal run (the pool throws when it is full).
export const EnemyBulletPool = defineActorPool(EnemyBullet, { size: 48 });
