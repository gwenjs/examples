import { defineStore } from "@gwenjs/core/store";

/** The orbit camera, mirrored: `orbit()` keeps its angle private, so the throw cannot read it (see Frictions). */
export const VIEW = {
  target: { x: 0, y: 2, z: 0 },
  radius: 13,
  elevation: 0.22,
  fov: Math.PI / 3,
  /** Radians per second while the orbit runs. */
  speed: 0.35,
};

/** What a run remembers: the requests of the DOM handlers and the camera mirror. */
export interface SandboxState {
  /** What the HUD shows now (fragments / blocks), to tell when it needs a redraw. */
  shown: string;
  /** The orbit runs: the camera turns around the wall. */
  orbiting: boolean;
  /** Angle of the camera around the wall, 0 = in front of it. */
  angle: number;
  /** Set by the DOM handlers, consumed once per frame by the system (spawns must run in a frame). `null`: no throw asked. */
  pendingThrow: { nx: number; ny: number } | null;
  pendingReset: boolean;
  pendingOrbit: boolean;
  /** Breaks done so far: the seed of the next fracture. */
  breaks: number;
}

/** One state per entry of the scene: a new entry starts again, nothing is reset by hand. */
export const Sandbox = defineStore(
  "sandbox",
  (): SandboxState => ({
    shown: "",
    orbiting: false,
    angle: 0,
    pendingThrow: null,
    pendingReset: false,
    pendingOrbit: false,
    breaks: 0,
  }),
  { scope: "scene" },
);
