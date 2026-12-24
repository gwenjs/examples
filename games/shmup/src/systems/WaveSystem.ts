import type { ActorHandle, ActorPool } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { BOSS_START_Y } from "../actors/Boss";
import { ENEMY_START_Y, type EnemyProps } from "../actors/Enemy";
import { PPM, WIDTH } from "../constants";
import { Run } from "../state";
import { WAVE_GAP, WAVES } from "../waves";

interface Deps {
  enemies: ActorPool<EnemyProps, void>;
  boss: ActorHandle<void, unknown>;
}

/** The director of a run: game time, the three waves from the table, then the boss. */
export const WaveSystem = defineSystem("WaveSystem", ({ enemies, boss }: Deps) => {
  const state = useStore(Run);
  // One props object and one place for every enemy: `acquire()` reads them during the call, and so does `Enemy`.
  const next: EnemyProps = { kind: "straight", hp: 1, points: 0, speed: 0 };
  const at: [number, number] = [0, ENEMY_START_Y / PPM];
  const place = { at };

  onUpdate((dt) => {
    state.time += dt;
    if (state.over || state.wave > WAVES.length) return;

    const table = WAVES[state.wave - 1]!;
    if (state.spawned < table.length) {
      state.waveTime += dt;
      while (state.spawned < table.length && table[state.spawned]!.at <= state.waveTime) {
        const { x, kind, hp, points, speed } = table[state.spawned]!;
        next.kind = kind;
        next.hp = hp;
        next.points = points;
        next.speed = speed;
        at[0] = x / PPM;
        enemies.acquire(next, place);
        state.spawned += 1;
      }
      return;
    }
    // Everything of this wave has spawned: wait until every enemy is gone, then start the next one.
    if (enemies.stats().active > 0) return;
    state.gap += dt;
    if (state.gap < WAVE_GAP) return;
    state.gap = 0;
    state.waveTime = 0;
    state.spawned = 0;
    state.wave += 1;
    if (state.wave > WAVES.length) {
      state.wave = WAVES.length + 1;
      boss.spawn({ at: [WIDTH / 2 / PPM, BOSS_START_Y / PPM] });
    }
  });
});
