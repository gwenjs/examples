import { emit } from "@gwenjs/core";
import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate, useQuery } from "@gwenjs/core/system";
import { Carrier, Move, Pos, Team } from "../components";
import { FIELD, Game, PLAYER_BASE } from "../state";

const HARVEST_RATE = 40;
const NEAR_FIELD = FIELD.r + 40;
const NEAR_BASE = 100;

/** Batch: the harvest loop. job 1 walks to the field, 2 fills the load, 3 walks back and deposits it as credits. */
export const HarvestSystem = defineSystem(() => {
  const state = useStore(Game);
  const harvesters = useQuery([Pos, Move, Carrier, Team]);
  onUpdate((dt) => {
    for (const chunk of harvesters) {
      const pos = chunk.get(Pos);
      const move = chunk.get(Move);
      const carrier = chunk.get(Carrier);
      for (let row = 0; row < chunk.count; row += 1) {
        const job = carrier.job[row]!;
        if (carrier.cap[row] === 0 || job === 0) continue;
        const x = pos.x[row]!;
        const y = pos.y[row]!;
        if (job === 1 && Math.hypot(x - FIELD.x, y - FIELD.y) < NEAR_FIELD) {
          carrier.job[row] = 2;
          move.mode[row] = 0;
        } else if (job === 2) {
          const take = Math.min(HARVEST_RATE * dt, state.fieldLeft, carrier.cap[row]! - carrier.load[row]!);
          carrier.load[row] = carrier.load[row]! + take;
          state.fieldLeft -= take;
          if (carrier.load[row]! >= carrier.cap[row]! || state.fieldLeft <= 0) {
            carrier.job[row] = 3;
            move.tx[row] = PLAYER_BASE.x;
            move.ty[row] = PLAYER_BASE.y;
            move.mode[row] = 1;
          }
        } else if (job === 3 && Math.hypot(x - PLAYER_BASE.x, y - PLAYER_BASE.y) < NEAR_BASE) {
          state.credits += carrier.load[row]!;
          carrier.load[row] = 0;
          emit("rts:deposit");
          if (state.fieldLeft > 0) {
            carrier.job[row] = 1;
            move.tx[row] = FIELD.x;
            move.ty[row] = FIELD.y;
            move.mode[row] = 1;
          } else {
            carrier.job[row] = 0;
            move.mode[row] = 0;
          }
        }
      }
    }
  });
});
