import { defineStore } from "@gwenjs/core/store";
import { INITIAL_LIVES } from "./constants";

export type Result = "lost" | "won";

interface RunState {
  score: number;
  lives: number;
  /** 1 to 3 for the waves, 4 for the boss. */
  wave: number;
  result: Result;
  /** Game time in seconds, advanced by `onUpdate(dt)`: nothing in the game reads the wall clock. */
  time: number;
  invulnerableUntil: number;
  /** True once the game over has been sent, so that it is sent once. */
  over: boolean;
  /** The wave director: seconds since the current wave started, enemies of the wave already spawned, seconds waited between two waves. */
  waveTime: number;
  spawned: number;
  gap: number;
}

/** The state of one run. The HUD reads it, the actors write it. Each entry of the game scene starts a new one: nothing resets it by hand. */
export const Run = defineStore(
  "run",
  (): RunState => ({
    score: 0,
    lives: INITIAL_LIVES,
    wave: 1,
    result: "lost",
    time: 0,
    invulnerableUntil: 0,
    over: false,
    waveTime: 0,
    spawned: 0,
    gap: 0,
  }),
  { scope: "scene" },
);
