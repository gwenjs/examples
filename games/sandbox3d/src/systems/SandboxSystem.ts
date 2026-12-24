import { emit, type EntityId } from "@gwenjs/core";
import { useActor, useActorLookup } from "@gwenjs/core/actor";
import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { onContact, usePhysics3D } from "@gwenjs/physics3d";
import { Ball } from "../actors/Ball";
import { Block } from "../actors/Block";
import { Fragment } from "../actors/Fragment";
import { aim, type Throw } from "../aim";
import { fracture, fractureReady, type Shard } from "../fracture";
import { Sandbox, VIEW } from "../state";

/** A ball slower than this (m/s) only bumps a block. A throw leaves at 32. */
const BREAK_SPEED = 5;
/** How hard the pieces are pushed away from the impact (m/s), and how much of the ball speed they keep. */
const BLAST = 2.5;
const CARRY = 0.2;

type Vec3 = { x: number; y: number; z: number };

/** A block that breaks, with the pieces to put in its place. */
export interface Break {
  blockId: EntityId;
  row: number;
  position: Vec3;
  rotation: { x: number; y: number; z: number; w: number };
  shards: { shard: Shard; velocity: Vec3 }[];
}

/** What the scene lets the system do: the actor handles stay in the scene. */
export interface World {
  spawnWall(): void;
  clear(): void;
  throwBall(shot: Throw): void;
  breakBlock(broken: Break): void;
  setOrbit(on: boolean): void;
}

/** Runs the requests the DOM handlers left in the state: reset, orbit, throw. One frame later, inside the engine. */
export const SandboxSystem = defineSystem((world: World) => {
  const physics = usePhysics3D();
  const state = useStore(Sandbox);
  const balls = useActorLookup(Ball);
  const blocks = useActorLookup(Block);
  const fragmentHandle = useActor(Fragment);
  const blockHandle = useActor(Block);
  /** Blocks a ball hit, waiting for the next frame to break (a contact arrives inside the physics step). Entity ids stay out of a store. */
  const hits: { block: EntityId; ball: EntityId }[] = [];

  // A ball that hits a block fast enough marks it. The break itself runs in the next frame.
  onContact((contact) => {
    if (!contact.started) return;
    const { entityA: a, entityB: b } = contact;
    const [ball, block] = balls.has(a) ? [a, b] : [b, a];
    if (!balls.has(ball) || !blocks.has(block)) return;
    const v = physics.getLinearVelocity(ball);
    if (!v || Math.hypot(v.x, v.y, v.z) < BREAK_SPEED) return;
    // A block hit twice keeps the last ball.
    const known = hits.find((hit) => hit.block === block);
    if (known) known.ball = ball;
    else hits.push({ block, ball });
  });

  onUpdate((dt) => {
    if (state.pendingReset) {
      state.pendingReset = false;
      world.clear();
      hits.length = 0;
      world.spawnWall();
      emit("sandbox:reset");
    }
    if (state.pendingOrbit) {
      state.pendingOrbit = false;
      state.orbiting = !state.orbiting;
      // `orbit()` restarts its angle at 0, so does the mirror.
      state.angle = 0;
      world.setOrbit(state.orbiting);
      emit("sandbox:orbit", state.orbiting);
    }
    if (state.orbiting) state.angle += VIEW.speed * dt;
    if (fractureReady()) {
      for (const { block, ball } of hits.splice(0)) {
        const broken = breakOf(block, ball);
        if (!broken) continue;
        world.breakBlock(broken);
        emit("sandbox:broke", block, broken.shards.length);
      }
    }
    if (state.pendingThrow) {
      const { nx, ny } = state.pendingThrow;
      state.pendingThrow = null;
      world.throwBall(aim(nx, ny, window.innerWidth / window.innerHeight, state.angle));
      emit("sandbox:thrown");
    }
    // Fragments and blocks come and go one frame after the request: the HUD redraws when the live counts change.
    const shown = `${fragmentHandle.count()}/${blockHandle.count()}`;
    if (shown !== state.shown) {
      state.shown = shown;
      emit("sandbox:count");
    }
  });

  /** The pieces of `blockId`, hit by `ballId`: from the two body poses, the impact point in block space. */
  function breakOf(blockId: EntityId, ballId: EntityId): Break | undefined {
    const row = blocks.get(blockId)?.row;
    if (row === undefined || !balls.has(ballId)) return undefined;
    const block = physics.getBodySnapshot(blockId);
    const ball = physics.getBodySnapshot(ballId);
    if (!block?.position || !block.rotation || !ball?.position) return undefined;
    const q = block.rotation;
    const ballVelocity = physics.getLinearVelocity(ballId) ?? { x: 0, y: 0, z: 0 };
    const blockVelocity = physics.getLinearVelocity(blockId) ?? { x: 0, y: 0, z: 0 };
    const impact = rotate(
      { x: ball.position.x - block.position.x, y: ball.position.y - block.position.y, z: ball.position.z - block.position.z },
      { x: -q.x, y: -q.y, z: -q.z, w: q.w },
    );
    state.breaks += 1;
    const shards = fracture(impact, state.breaks).map((shard) => {
      const away = rotate({ x: shard.centroid.x - impact.x, y: shard.centroid.y - impact.y, z: shard.centroid.z - impact.z }, q);
      const length = Math.hypot(away.x, away.y, away.z) || 1;
      return {
        shard,
        velocity: {
          x: blockVelocity.x + (away.x / length) * BLAST + ballVelocity.x * CARRY,
          y: blockVelocity.y + (away.y / length) * BLAST + ballVelocity.y * CARRY,
          z: blockVelocity.z + (away.z / length) * BLAST + ballVelocity.z * CARRY,
        },
      };
    });
    return { blockId, row, position: block.position, rotation: q, shards };
  }
});

/** `v` turned by the unit quaternion `q`. */
function rotate(v: Vec3, q: { x: number; y: number; z: number; w: number }): Vec3 {
  // v + 2 * cross(q.xyz, cross(q.xyz, v) + q.w * v)
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}
