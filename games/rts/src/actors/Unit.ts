import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate, useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { Carrier, Hp, Kind, Move, Pos, Team, Weapon } from "../components";
import type { UnitProps } from "../state";

export const UnitPrefab = definePrefab([Pos, Move, Team, Hp, Carrier, Weapon, Kind], {
  init: (p: UnitProps, set) => {
    set(Pos, { x: p.x, y: p.y });
    set(Move, { tx: p.tx, ty: p.ty, speed: p.speed, mode: p.mode });
    set(Team, { side: p.side });
    set(Hp, { hp: p.hp, max: p.max });
    set(Carrier, { cap: p.cap });
    set(Weapon, { range: p.range, dmg: p.dmg, rate: p.rate });
    set(Kind, { kind: p.kind });
    set.at(p.x, p.y);
  },
});

/** A harvester or a fighter: a small CSS shape that follows its `Pos`. The systems move `Pos`, the actor copies it. */
export const UnitActor = defineActor(UnitPrefab, () => {
  const id = useEntityId();
  const transform = useTransform();
  const html = useHTML("units", String(id));
  const pos = useComponent(Pos);
  const kind = useComponent(Kind);
  const team = useComponent(Team);
  const hp = useComponent(Hp);
  let node: HTMLElement | null = null;
  let ticks = 0;
  onStart(() => {
    html.mount(`<div class="rts-u" data-rts-id="${id}"></div>`);
    html.follow(id);
  });
  onUpdate(() => {
    transform.setPosition(pos.x, pos.y);
    node ??= document.querySelector<HTMLElement>(`[data-rts-id="${id}"]`);
    // The unit is named (so selectable and visible) once its slot has been placed: two frames after the spawn.
    if (++ticks === 3) {
      node?.setAttribute("data-rts-unit", kind.kind === 0 ? "harvester" : "fighter");
      node?.setAttribute("data-rts-team", team.side === 0 ? "player" : "enemy");
    }
    node?.style.setProperty("--hp", String(Math.max(0, hp.hp / hp.max)));
  });
});
