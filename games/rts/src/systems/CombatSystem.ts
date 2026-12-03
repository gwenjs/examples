import { emit } from "@gwenjs/core";
import { defineSystem, onUpdate, useQuery } from "@gwenjs/core/system";
import { Hp, Move, Pos, Team, Weapon } from "../components";

const AGGRO = 260;
const xs: number[] = [];
const ys: number[] = [];
const sides: number[] = [];
const damage: number[] = [];

/** Batch: every armed unit shoots the nearest enemy in range (and stops, unless a player order is walking it); an idle one walks toward an enemy that is close. */
export const CombatSystem = defineSystem(() => {
  const targets = useQuery([Pos, Hp, Team]);
  const shooters = useQuery([Pos, Weapon, Team, Move]);
  onUpdate((dt) => {
    xs.length = ys.length = sides.length = damage.length = 0;
    for (const chunk of targets) {
      const pos = chunk.get(Pos);
      const team = chunk.get(Team);
      for (let row = 0; row < chunk.count; row += 1) {
        xs.push(pos.x[row]!);
        ys.push(pos.y[row]!);
        sides.push(team.side[row]!);
        damage.push(0);
      }
    }
    for (const chunk of shooters) {
      const pos = chunk.get(Pos);
      const weapon = chunk.get(Weapon);
      const team = chunk.get(Team);
      const move = chunk.get(Move);
      for (let row = 0; row < chunk.count; row += 1) {
        if (weapon.dmg[row] === 0) continue;
        weapon.cd[row] = weapon.cd[row]! - dt;
        let best = -1;
        let bestDist = Infinity;
        for (let i = 0; i < xs.length; i += 1) {
          if (sides[i] === team.side[row]) continue;
          const d = Math.hypot(xs[i]! - pos.x[row]!, ys[i]! - pos.y[row]!);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
        if (best < 0) continue;
        if (bestDist <= weapon.range[row]!) {
          // A player order (mode 2) wins over the auto-stop: the unit shoots on the move until it arrives.
          if (move.mode[row] !== 2) move.mode[row] = 0;
          if (weapon.cd[row]! <= 0) {
            damage[best] = damage[best]! + weapon.dmg[row]!;
            weapon.cd[row] = weapon.rate[row]!;
            emit("rts:hit");
          }
        } else if (bestDist < AGGRO && move.mode[row] === 0) {
          move.tx[row] = xs[best]!;
          move.ty[row] = ys[best]!;
          move.mode[row] = 1;
        }
      }
    }
    let index = 0;
    for (const chunk of targets) {
      const hp = chunk.get(Hp);
      for (let row = 0; row < chunk.count; row += 1) {
        hp.hp[row] = hp.hp[row]! - damage[index]!;
        index += 1;
      }
    }
  });
});
