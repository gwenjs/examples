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
  /** Live fragments, shown by the HUD. */
  fragments: number;
  /** The orbit runs: the camera turns around the wall. */
  orbiting: boolean;
  /** Angle of the camera around the wall, 0 = in front of it. */
  angle: number;
  /** Set by the DOM handlers, consumed once per frame by the system (spawns must run in a frame). */
  pendingThrow: { nx: number; ny: number } | undefined;
  pendingReset: boolean;
  pendingOrbit: boolean;
  /** Entity id of every live block, with its wall row. */
  blocks: Map<bigint, number>;
  /** Entity id of every live ball. */
  balls: Set<bigint>;
}

export function createState(): SandboxState {
  return {
    fragments: 0,
    orbiting: false,
    angle: 0,
    pendingThrow: undefined,
    pendingReset: false,
    pendingOrbit: false,
    blocks: new Map(),
    balls: new Set(),
  };
}
