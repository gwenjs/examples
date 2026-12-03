import { defineActor, definePrefab, onDestroy, onRelease, onReset, onStart, useEntityId } from "@gwenjs/core/actor";
import type { ActorPool } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { onContact, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { PPM } from "../constants";
import { CENTERED, shape } from "../dom";
import { hostiles, otherOf, playerBullets } from "../registry";

export interface BulletProps {
  x: number;
  y: number;
  /** The pool this bullet comes from, to give itself back. */
  pool: ActorPool<BulletProps, void>;
}

/** Pixels per second, going up. */
const SPEED = 700;
const HALF_WIDTH = 3;
const HALF_HEIGHT = 8;

/**
 * A bullet of the ship, taken from a pool. Dynamic body without gravity and a sensor collider:
 * it goes through enemies (no push) and physics2d reports the overlap as a contact.
 */
export const Bullet = defineActor(definePrefab([]), (props: BulletProps) => {
  const id = useEntityId();
  const html = useHTML("world", String(id));
  const physics = usePhysics2D();
  let pool = props.pool;
  let alive = false;

  /** Used by the first spawn and by every reuse: a pooled actor does not run its factory again. */
  function place(next: BulletProps): void {
    pool = next.pool;
    alive = true;
    physics.addRigidBody(id, "dynamic", next.x / PPM, next.y / PPM, { gravityScale: 0, fixedRotation: true });
    physics.addBoxCollider(id, HALF_WIDTH / PPM, HALF_HEIGHT / PPM, { isSensor: true, layer: "bullet", mask: ["enemy"] });
    physics.setLinearVelocity(id, 0, -SPEED / PPM);
    html.syncWorldPosition(next.x, next.y);
    html.setVisible(true);
    playerBullets.set(id, bullet);
  }

  const bullet = {
    get alive() {
      return alive;
    },
    consume() {
      if (!alive) return;
      alive = false;
      playerBullets.delete(id);
      pool.release(id);
    },
  };

  onStart(() => {
    html.mount(
      shape(`${CENTERED}width:${HALF_WIDTH * 2}px;height:${HALF_HEIGHT * 2}px;border-radius:3px;background:#ffe9a8;box-shadow:0 0 8px #ffb347`, {
        "data-bullet": "",
      }),
    );
    place(props);
  });
  onReset(place);
  onRelease(() => {
    alive = false;
    playerBullets.delete(id);
    physics.removeBody(id);
    html.setVisible(false);
  });
  onDestroy(() => {
    playerBullets.delete(id);
    physics.removeBody(id);
  });

  onContact((contact) => {
    if (!alive || !contact.started) return;
    const target = hostiles.get(otherOf(id, contact));
    if (target?.alive !== true) return;
    bullet.consume();
    target.damage(1);
  });

  onUpdate(() => {
    if (!alive) return;
    const position = physics.getPosition(id);
    if (position === null) return;
    html.syncWorldPosition(position.x * PPM, position.y * PPM);
    if (position.y * PPM < -HALF_HEIGHT * 2) bullet.consume();
  });
});
