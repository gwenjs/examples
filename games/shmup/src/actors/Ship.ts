import { defineActor, onStart, useActorLookup, useActorPool, useEntityId, useTransform } from "@gwenjs/core/actor";
import { emit } from "@gwenjs/core";
import { useStore } from "@gwenjs/core/store";
import { onUpdate } from "@gwenjs/core/system";
import { usePlayer } from "@gwenjs/input";
import { useBoxCollider, useDynamicBody, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { HEIGHT, INVULNERABLE_SECONDS, PPM, WIDTH } from "../constants";
import { CENTERED, shape } from "../dom";
import { Groups } from "../groups";
import { actions } from "../input";
import { Run } from "../state";
import { Boss } from "./Boss";
import { BulletPool } from "./Bullet";
import { Enemy } from "./Enemy";
import { EnemyBullet } from "./EnemyBullet";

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
 * its `onEnter` runs when an enemy or an enemy bullet starts to overlap it.
 */
export const Ship = defineActor(() => {
  const id = useEntityId();
  const bullets = useActorPool(BulletPool);
  const state = useStore(Run);
  const hostiles = useActorLookup([Enemy, Boss, EnemyBullet]);
  const html = useHTML("world", String(id));
  const physics = usePhysics2D();
  // Not `useAction`: the state it returns at setup time is a snapshot that never changes, see README (Frictions).
  const player = usePlayer(0);
  let sinceShot = FIRE_EVERY;
  // One place for every shot: `acquire()` reads it during the call.
  const nose: [number, number] = [0, 0];
  const shotPlace = { at: nose };
  let element: HTMLElement | undefined;

  // The body starts at the place of the transform.
  useTransform().setPosition(START_X / PPM, START_Y / PPM);
  const body = useDynamicBody({ gravityScale: 0, fixedRotation: true });
  const hull = useBoxCollider({
    w: (2 * HALF_WIDTH) / PPM,
    h: (2 * HALF_HEIGHT) / PPM,
    sensor: true,
    group: Groups.ship,
  });

  onStart(() => {
    element = shape(
      `${CENTERED}width:${HALF_WIDTH * 2}px;height:${HALF_HEIGHT * 2}px;background:linear-gradient(#ffd166,#ef8354);clip-path:polygon(50% 0,100% 85%,70% 70%,50% 100%,30% 70%,0 85%)`,
      { "data-ship": "" },
    );
    html.mount(element);
    html.syncWorldPosition(START_X, START_Y);
  });

  hull.onEnter((entity) => {
    const other = hostiles.get(entity);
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
    emit("nav:gameOver", state.score, state.result);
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
    body.setVelocity(vx / PPM, vy / PPM);
    html.syncWorldPosition(x, y);
    if (element !== undefined) element.style.opacity = state.time < state.invulnerableUntil ? "0.45" : "1";

    sinceShot += dt;
    const fire = player.action(actions.Fire);
    // A press shorter than one step is `isJustTriggered` only, at the next step.
    if ((fire.isPressed || fire.isJustTriggered) && sinceShot >= FIRE_EVERY) {
      sinceShot = 0;
      nose[0] = position.x;
      nose[1] = position.y - HALF_HEIGHT / PPM;
      bullets.acquire(shotPlace);
      emit("fx:shoot");
    }
  });
});
