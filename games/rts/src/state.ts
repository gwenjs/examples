import { defineStore } from "@gwenjs/core/store";

/** The world is 3000 x 2000 px at zoom 1. Units are CSS px. */
export const WORLD = { w: 3000, h: 2000 };
export const VIEW = { w: 1280, h: 720 };
/** Camera zoom as a scale: 1 = one world px is one screen px, above 1 zooms in. */
export const ZOOM = { min: 0.5, max: 2 };
export const PLAYER_BASE = { x: 200, y: 300 };
export const ENEMY_BASE = { x: 2700, y: 1750 };
export const FIELD = { x: 700, y: 300, r: 70 };
export const START_CREDITS = 100;
export const START_FIELD = 2000;
export const COST = { harvester: 50, fighter: 80 } as const;
export type UnitKind = keyof typeof COST;

const STATS = {
  harvester: { kind: 0, hp: 40, max: 40, speed: 100, cap: 100, dmg: 0, range: 0, rate: 1 },
  fighter: { kind: 1, hp: 60, max: 60, speed: 110, cap: 0, dmg: 7, range: 130, rate: 0.8 },
};

/** The spawn props of one unit: the `init` of `UnitPrefab` writes them in the components. */
export const unitProps = (kind: UnitKind, side: 0 | 1, x: number, y: number, to?: { x: number; y: number }) => ({
  ...STATS[kind],
  side,
  x,
  y,
  tx: to?.x ?? x,
  ty: to?.y ?? y,
  mode: to ? 1 : 0,
});
export type UnitProps = ReturnType<typeof unitProps>;

/** A unit that the enemy AI asks the build system to spawn. */
interface SpawnRequest {
  kind: UnitKind;
  side: 0 | 1;
  x: number;
  y: number;
  to?: { x: number; y: number };
}

/** A mouse event of the window. */
interface PointerRecord {
  type: "down" | "up";
  button: number;
  x: number;
  y: number;
}

/** What a run remembers. */
export interface GameState {
  credits: number;
  fieldLeft: number;
  time: number;
  result: "" | "win" | "lose";
  /** Entity ids as strings: they come back from the `data-rts-id` attribute of the DOM element. */
  selection: string[];
  /** Mouse events from the window, in order. The input device sees no click whose down and up share a frame. */
  pointer: { x: number; y: number; events: PointerRecord[] };
  box: null | { x0: number; y0: number; x1: number; y1: number };
  buildQueue: UnitKind[];
  spawnQueue: SpawnRequest[];
  cam: { x: number; y: number; zoom: number };
}

/**
 * Shared game state. Systems, actors and the DOM handlers of the HUD read and write it. A DOM click runs outside the
 * engine context, so it cannot `emit`: it queues here and a system consumes the queue. A new entry of the game scene
 * starts again from these values.
 */
export const Game = defineStore(
  "rts:game",
  (): GameState => ({
    credits: START_CREDITS,
    fieldLeft: START_FIELD,
    time: 0,
    result: "",
    selection: [],
    pointer: { x: 0, y: 0, events: [] },
    box: null,
    buildQueue: [],
    spawnQueue: [],
    cam: { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 },
  }),
  { scope: "scene" },
);
