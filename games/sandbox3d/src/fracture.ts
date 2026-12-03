// Named import: the docs write a default import (gwen@v1-alpha:docs/api/physics3d-fracture.md:42), the package has none (see README, Frictions).
import { initFracture, voronoi_fracture } from "@gwenjs/physics3d-fracture";
import { BLOCK } from "./wall";

/** One piece of a broken block, in the local space of the block (its origin is the block centre). */
export interface Shard {
  /** x, y, z of each corner. */
  vertices: Float32Array;
  /** Three corner numbers per triangle, outward winding. */
  indices: Uint32Array;
  centroid: { x: number; y: number; z: number };
  /** Cubic metres: the block is 1. */
  volume: number;
}

/** Pieces asked of the fracture: Voronoi cells that come out empty are dropped, so fewer come back. */
const SHARDS = 8;

const H = BLOCK / 2;
// The 8 corners of the block and its 12 triangles. The winding is outward: the example of the docs
// (gwen@v1-alpha:docs/api/physics3d-fracture.md) winds inward, and the shards would then be drawn inside out.
const CORNERS = new Float32Array([-H, -H, -H, H, -H, -H, H, H, -H, -H, H, -H, -H, -H, H, H, -H, H, H, H, H, -H, H, H]);
const TRIANGLES = new Uint32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 5, 4, 0, 1, 5, 2, 7, 6, 2, 3, 7, 0, 7, 3, 0, 4, 7, 1, 6, 5, 1, 2, 6]);

// `initFracture` fetches the WASM binary: the first break waits for it.
let ready = false;
void initFracture()
  .then(() => {
    ready = true;
  })
  .catch((error: unknown) => {
    console.error("sandbox3d: the fracture WASM did not load, blocks will not break", error);
  });

/** `true` once the WASM module is loaded: until then `fracture` cannot be called. */
export function fractureReady(): boolean {
  return ready;
}

/**
 * Breaks a block at `impact` (local space, clamped to the block).
 *
 * The docs do not give the layout of the returned buffer (they say to check the changelog). Read from a real call, it is:
 * `[shardCount, then per shard: cornerCount, triangleCount, cornerCount * 3 coordinates, triangleCount * 3 corner numbers]`.
 * Every number is an f32. The sum of the shard volumes is the volume of the block.
 */
export function fracture(impact: { x: number; y: number; z: number }, seed: number): Shard[] {
  const clamp = (v: number): number => Math.max(-H, Math.min(H, v));
  const out = voronoi_fracture(CORNERS, TRIANGLES, clamp(impact.x), clamp(impact.y), clamp(impact.z), SHARDS, seed);
  const shards: Shard[] = [];
  let at = 1;
  for (let s = 0; s < out[0]; s += 1) {
    const corners = out[at];
    const triangles = out[at + 1];
    at += 2;
    const vertices = out.slice(at, at + corners * 3);
    at += corners * 3;
    const indices = Uint32Array.from(out.subarray(at, at + triangles * 3));
    at += triangles * 3;
    // A convex hull needs 4 corners.
    if (corners < 4) continue;
    shards.push({ vertices, indices, centroid: centroidOf(vertices), volume: volumeOf(vertices, indices) });
  }
  return shards;
}

function centroidOf(vertices: Float32Array): Shard["centroid"] {
  const count = vertices.length / 3;
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < vertices.length; i += 3) {
    x += vertices[i];
    y += vertices[i + 1];
    z += vertices[i + 2];
  }
  return { x: x / count, y: y / count, z: z / count };
}

/** Sum of the signed tetrahedra on the origin. */
function volumeOf(v: Float32Array, indices: Uint32Array): number {
  let total = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    total +=
      (v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) -
        v[a + 1] * (v[b] * v[c + 2] - v[b + 2] * v[c]) +
        v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c])) /
      6;
  }
  return Math.abs(total);
}
