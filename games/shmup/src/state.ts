import { INITIAL_LIVES } from "./constants";

export type Result = "lost" | "won";

/** The state of one run. The HUD reads it, the actors write it. `resetRun` runs when the game scene is entered. */
export const state = {
  score: 0,
  lives: INITIAL_LIVES,
  /** 1 to 3 for the waves, 4 for the boss. */
  wave: 1,
  result: "lost" as Result,
  /** Game time in seconds, advanced by `onUpdate(dt)`: nothing in the game reads the wall clock. */
  time: 0,
  invulnerableUntil: 0,
  /** True once the game over has been sent, so that it is sent once. */
  over: false,
  /** The wave director: seconds since the current wave started, enemies of the wave already spawned, seconds waited between two waves. */
  waveTime: 0,
  spawned: 0,
  gap: 0,
};

export function resetRun(): void {
  state.score = 0;
  state.lives = INITIAL_LIVES;
  state.wave = 1;
  state.result = "lost";
  state.time = 0;
  state.invulnerableUntil = 0;
  state.over = false;
  // The scene factory and its systems run once, so the director starts again from here, not from its own closure.
  state.waveTime = 0;
  state.spawned = 0;
  state.gap = 0;
}
