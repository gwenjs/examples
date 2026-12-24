import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { ENEMY_BASE, Game, PLAYER_BASE } from "../state";

const FIRST_WAVE = 45;
const EVERY = 40;

/** The enemy base sends a small wave of fighters at the player base: first at 45 s of game time, then every 40 s. */
export const EnemyAISystem = defineSystem(() => {
  const state = useStore(Game);
  let wave = 0;
  onUpdate((dt) => {
    state.time += dt;
    if (state.result || state.time < FIRST_WAVE + wave * EVERY) return;
    wave += 1;
    for (let i = 0; i < 1 + wave; i += 1) {
      state.spawnQueue.push({
        kind: "fighter",
        side: 1,
        x: ENEMY_BASE.x - 90,
        y: ENEMY_BASE.y - 40 + i * 30,
        to: { x: PLAYER_BASE.x + 100, y: PLAYER_BASE.y + i * 30 },
      });
    }
  });
});
