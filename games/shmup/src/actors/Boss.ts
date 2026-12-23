import { defineActor, definePrefab, onDestroy, onStart, useEntityId } from "@gwenjs/core/actor";
import type { ActorPool } from "@gwenjs/core/actor";
import { emit } from "@gwenjs/core";
import { onUpdate } from "@gwenjs/core/system";
import { useKinematicBody, usePhysics2D } from "@gwenjs/physics2d";
import { useHTML } from "@gwenjs/renderer-html";
import { PPM, WIDTH } from "../constants";
import { CENTERED, shape } from "../dom";
import { hostiles, type Hostile } from "../registry";
import { state } from "../state";
import type { EnemyBulletProps } from "./EnemyBullet";

export interface BossProps {
  bullets: ActorPool<EnemyBulletProps, void>;
}

export const BOSS_HP = 40;
const HALF_WIDTH = 60;
const HALF_HEIGHT = 36;
const REST_Y = 110;
const FIRE_EVERY = 1.1;
const BOSS_BULLET_SPEED = 240;
/** Sideways speed of the three shots. */
const SPREAD = [-90, 0, 90];
const BOSS_POINTS = 1000;

const BossPrefab = definePrefab([], {
  init: (_props: BossProps, set) => set.at(WIDTH / 2 / PPM, -HALF_HEIGHT / PPM),
});

/** The boss: it comes down, sways from side to side and fires three shots at a time. It does not die from a crash. */
export const Boss = defineActor(BossPrefab, (props: BossProps) => {
  const id = useEntityId();
  const html = useHTML("world", String(id));
  const physics = usePhysics2D();
  const body = useKinematicBody();
  physics.addBoxCollider(id, HALF_WIDTH / PPM, HALF_HEIGHT / PPM, { layer: "enemy", mask: ["bullet", "ship"] });
  let alive = true;
  let hp = BOSS_HP;
  let age = 0;
  let sinceShot = 0;
  let y = -HALF_HEIGHT;
  const shot: EnemyBulletProps = { vx: 0, vy: BOSS_BULLET_SPEED, pool: props.bullets };
  const muzzle: [number, number] = [0, 0];
  const shotPlace = { at: muzzle };
  const bar = shape("position:absolute;left:0;top:0;height:6px;background:#ff5d73;width:100%");

  const hostile: Hostile = {
    get alive() {
      return alive;
    },
    damage(amount) {
      hp -= amount;
      bar.style.width = `${Math.max(0, hp) / BOSS_HP * 100}%`;
      emit("fx:enemyHit");
      if (hp > 0) return;
      alive = false;
      hostiles.delete(id);
      state.score += BOSS_POINTS;
      state.result = "won";
      emit("fx:boss");
      if (!state.over) {
        state.over = true;
        emit("nav:gameOver");
      }
    },
    crash() {
      // The ship ramming the boss does not hurt it.
    },
  };
  hostiles.set(id, hostile);

  onStart(() => {
    html.mount(
      shape(
        `${CENTERED}width:${HALF_WIDTH * 2}px;height:${HALF_HEIGHT * 2}px;background:#c77dff;clip-path:polygon(0 0,100% 0,85% 100%,15% 100%)`,
        { "data-boss": "" },
        [bar],
      ),
    );
  });
  onDestroy(() => {
    hostiles.delete(id);
    physics.removeBody(id);
  });

  onUpdate((dt) => {
    if (!alive) return;
    age += dt;
    y = Math.min(REST_Y, y + 60 * dt);
    const x = WIDTH / 2 + 240 * Math.sin(age * 0.8);
    body.moveTo(x / PPM, y / PPM);
    html.syncWorldPosition(x, y);
    sinceShot += dt;
    if (sinceShot >= FIRE_EVERY && y >= REST_Y) {
      sinceShot = 0;
      muzzle[0] = x / PPM;
      muzzle[1] = (y + HALF_HEIGHT) / PPM;
      for (const vx of SPREAD) {
        shot.vx = vx;
        props.bullets.acquire(shot, shotPlace);
      }
    }
  });
});
