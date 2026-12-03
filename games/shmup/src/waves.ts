import type { EnemyKind } from "./actors/Enemy";

/** One enemy of a wave, `at` seconds after the wave started. */
export interface Spawn {
  at: number;
  x: number;
  kind: EnemyKind;
  hp: number;
  points: number;
  /** Pixels per second, going down. */
  speed: number;
}

/** A fixed table, so that every run plays the same: no random number anywhere. */
function line(count: number, first: number, every: number, make: (index: number) => Omit<Spawn, "at">): Spawn[] {
  return Array.from({ length: count }, (_, index) => ({ at: first + index * every, ...make(index) }));
}

export const WAVES: readonly (readonly Spawn[])[] = [
  // Wave 1: six drifters, one per second, in the column where the ship starts.
  line(6, 1, 1, () => ({ x: 400, kind: "straight", hp: 1, points: 100, speed: 140 })),
  // Wave 2: eight drifters that sway, in two columns.
  line(8, 1, 0.8, (i) => ({ x: i % 2 === 0 ? 250 : 550, kind: "zigzag", hp: 1, points: 150, speed: 120 })),
  // Wave 3: ten armoured drifters that fire, across the field.
  line(10, 1, 0.6, (i) => ({ x: 80 + i * 70, kind: "shooter", hp: 2, points: 250, speed: 100 })),
];

/** Seconds between the end of a wave (all its enemies gone) and the start of the next one. */
export const WAVE_GAP = 1.5;
