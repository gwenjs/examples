import { defineSystem, onUpdate, useQuery } from "@gwenjs/core/system";
import { Move, Pos } from "../components";

/** Batch: every walking entity steps toward its target and stops on it. */
export const MovementSystem = defineSystem(() => {
  const walkers = useQuery([Pos, Move]);
  onUpdate((dt) => {
    for (const chunk of walkers) {
      const pos = chunk.get(Pos);
      const move = chunk.get(Move);
      for (let row = 0; row < chunk.count; row += 1) {
        if (move.mode[row] === 0) continue;
        const dx = move.tx[row]! - pos.x[row]!;
        const dy = move.ty[row]! - pos.y[row]!;
        const dist = Math.hypot(dx, dy);
        const step = move.speed[row]! * dt;
        if (dist <= step) {
          pos.x[row] = move.tx[row]!;
          pos.y[row] = move.ty[row]!;
          move.mode[row] = 0;
        } else {
          pos.x[row] = pos.x[row]! + (dx / dist) * step;
          pos.y[row] = pos.y[row]! + (dy / dist) * step;
        }
      }
    }
  });
});
