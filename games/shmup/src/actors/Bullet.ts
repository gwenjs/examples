import { defineActor, definePrefab, onDestroy, onEnable, onRelease, onReset, onStart, useEntityId } from "@gwenjs/core/actor";
import type { ActorPool } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { onContact, useBoxCollider, useDynamicBody, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { PPM } from "../constants";
import { CENTERED, shape } from "../dom";
import { hostiles, otherOf, playerBullets } from "../registry";

/** A bullet starts at the place given to `pool.acquire(props, place)`, in metres. */
export interface BulletProps {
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
  const body = useDynamicBody({ gravityScale: 0, fixedRotation: true });
  useBoxCollider({ w: (2 * HALF_WIDTH) / PPM, h: (2 * HALF_HEIGHT) / PPM, isSensor: true, layer: "bullet", mask: ["enemy"] });
  let pool = props.pool;
  let alive = false;

  /** Used by the first spawn and by every reuse: a pooled actor does not run its factory again. */
  function begin(next: BulletProps): void {
    pool = next.pool;
    alive = true;
    playerBullets.set(id, bullet);
  }

  /** A body starts each life at rest, at the place of the bullet. Before its first step it gives that place. */
  function launch(): void {
    body.setVelocity(0, -SPEED / PPM);
    draw();
    html.setVisible(true);
  }

  /** Draws the bullet where its body is, and returns its height in pixels. */
  function draw(): number {
    const position = physics.getPosition(id);
    if (position === null) return 0;
    html.syncWorldPosition(position.x * PPM, position.y * PPM);
    return position.y * PPM;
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
    begin(props);
    launch();
  });
  onReset(begin);
  // On a reuse the body is back in the simulation after `onReset`: `useDynamicBody` put it there in its own `onEnable`.
  onEnable(launch);
  onRelease(() => {
    alive = false;
    playerBullets.delete(id);
    html.setVisible(false);
  });
  onDestroy(() => playerBullets.delete(id));

  onContact((contact) => {
    if (!alive || !contact.started) return;
    const target = hostiles.get(otherOf(id, contact));
    if (target?.alive !== true) return;
    bullet.consume();
    target.damage(1);
  });

  onUpdate(() => {
    if (alive && draw() < -HALF_HEIGHT * 2) bullet.consume();
  });
});
