import type { EntityId } from "@gwenjs/core";

/** The orbit camera, mirrored: `orbit()` keeps its angle private, so the throw cannot read it (see Frictions). */
export const VIEW = {
  target: { x: 0, y: 2, z: 0 },
  radius: 13,
  elevation: 0.22,
  fov: Math.PI / 3,
  /** Radians per second while the orbit runs. */
  speed: 0.35,
};

/** What a run remembers. One per scene, handed to its systems. */
export interface SandboxState {
  /** Every live fragment: the HUD shows how many. */
  fragmentIds: Set<bigint>;
  /** What the HUD shows now (fragments / blocks), to tell when it needs a redraw. */
  shown: string;
  /** The orbit runs: the camera turns around the wall. */
  orbiting: boolean;
  /** Angle of the camera around the wall, 0 = in front of it. */
  angle: number;
  /** Set by the DOM handlers, consumed once per frame by the system (spawns must run in a frame). */
  pendingThrow: { nx: number; ny: number } | undefined;
  pendingReset: boolean;
  pendingOrbit: boolean;
  /** Every live block by its entity id (a physics contact gives a plain bigint, the physics calls want the branded id), with its wall row. */
  blocks: Map<bigint, { id: EntityId; row: number }>;
  /** Every live ball, same keys. */
  balls: Map<bigint, EntityId>;
  /** Blocks a ball hit, waiting for the next frame to break (a contact arrives inside the physics step). */
  hits: Map<bigint, bigint>;
  /** Breaks done so far: the seed of the next fracture. */
  breaks: number;
}

export function createState(): SandboxState {
  return {
    fragmentIds: new Set(),
    shown: "",
    orbiting: false,
    angle: 0,
    pendingThrow: undefined,
    pendingReset: false,
    pendingOrbit: false,
    blocks: new Map(),
    balls: new Map(),
    hits: new Map(),
    breaks: 0,
  };
}
