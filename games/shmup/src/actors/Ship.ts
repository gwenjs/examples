import { defineActor, definePrefab, onDestroy, onStart, useEntityId } from "@gwenjs/core/actor";
import type { ActorPool } from "@gwenjs/core/actor";
import { emit } from "@gwenjs/core";
import { onUpdate } from "@gwenjs/core/system";
import { usePlayer } from "@gwenjs/input";
import { onContact, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { HEIGHT, INVULNERABLE_SECONDS, PPM, WIDTH } from "../constants";
import { CENTERED, shape } from "../dom";
import { actions } from "../input";
import { hostiles, otherOf } from "../registry";
import { state } from "../state";
import type { BulletProps } from "./Bullet";

export interface ShipProps {
  bullets: ActorPool<BulletProps, void>;
}

/** Pixels per second. */
const SPEED = 320;
const HALF_WIDTH = 18;
const HALF_HEIGHT = 20;
const START_X = WIDTH / 2;
const START_Y = HEIGHT - 60;
/** Seconds between two shots while the fire button is held. */
const FIRE_EVERY = 0.16;

/**
 * The player's ship. Dynamic body without gravity, driven with a velocity, and a sensor collider:
 * physics2d reports a contact when an enemy or an enemy bullet overlaps it.
 */
export const Ship = defineActor(definePrefab([]), (props: ShipProps) => {
  const id = useEntityId();
  const html = useHTML("world", String(id));
  const physics = usePhysics2D();
  // Not `useAction`: the state it returns at setup time is a snapshot that never changes, see README (Frictions).
  const player = usePlayer(0);
  let sinceShot = FIRE_EVERY;
  // One props object and one place for every shot: `acquire()` reads them during the call.
  const shot: BulletProps = { pool: props.bullets };
  const nose: [number, number] = [0, 0];
  const shotPlace = { at: nose };
  let element: HTMLElement | undefined;

  physics.addRigidBody(id, "dynamic", START_X / PPM, START_Y / PPM, { gravityScale: 0, fixedRotation: true });
  physics.addBoxCollider(id, HALF_WIDTH / PPM, HALF_HEIGHT / PPM, {
    isSensor: true,
    layer: "ship",
    mask: ["enemy", "enemyBullet"],
  });

  onStart(() => {
    element = shape(
      `${CENTERED}width:${HALF_WIDTH * 2}px;height:${HALF_HEIGHT * 2}px;background:linear-gradient(#ffd166,#ef8354);clip-path:polygon(50% 0,100% 85%,70% 70%,50% 100%,30% 70%,0 85%)`,
      { "data-ship": "" },
    );
    html.mount(element);
    html.syncWorldPosition(START_X, START_Y);
  });
  onDestroy(() => physics.removeBody(id));

  onContact((contact) => {
    if (!contact.started) return;
    const other = hostiles.get(otherOf(id, contact));
    if (other?.alive !== true) return;
    other.crash();
    // Once the game is over a second hit counts for nothing: the lives never go below 0.
    if (state.over || state.time < state.invulnerableUntil) return;
    state.lives -= 1;
    state.invulnerableUntil = state.time + INVULNERABLE_SECONDS;
    emit("fx:shipHit");
    if (state.lives > 0) return;
    state.over = true;
    state.result = "lost";
    emit("nav:gameOver");
  });

  onUpdate((dt) => {
    const move = player.action(actions.Move).value;
    const position = physics.getPosition(id);
    if (position === null) return;
    const x = position.x * PPM;
    const y = position.y * PPM;
    // Stop at the edges of the play field.
    const vx = (x <= HALF_WIDTH && move.x < 0) || (x >= WIDTH - HALF_WIDTH && move.x > 0) ? 0 : move.x * SPEED;
    const vy = (y <= HALF_HEIGHT && move.y < 0) || (y >= HEIGHT - HALF_HEIGHT && move.y > 0) ? 0 : move.y * SPEED;
    physics.setLinearVelocity(id, vx / PPM, vy / PPM);
    html.syncWorldPosition(x, y);
    if (element !== undefined) element.style.opacity = state.time < state.invulnerableUntil ? "0.45" : "1";

    sinceShot += dt;
    if (player.action(actions.Fire).isPressed && sinceShot >= FIRE_EVERY) {
      sinceShot = 0;
      nose[0] = position.x;
      nose[1] = position.y - HALF_HEIGHT / PPM;
      props.bullets.acquire(shot, shotPlace);
      emit("fx:shoot");
    }
  });
});
