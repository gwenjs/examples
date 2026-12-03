import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate, useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { Carrier, Hp, Kind, Move, Pos, Team, Weapon } from "../components";
import type { UnitProps } from "../state";

export const UnitPrefab = definePrefab([
  { def: Pos, defaults: { x: 0, y: 0 } },
  { def: Move, defaults: { tx: 0, ty: 0, speed: 100, mode: 0 } },
  { def: Team, defaults: { side: 0 } },
  { def: Hp, defaults: { hp: 40, max: 40 } },
  { def: Carrier, defaults: { load: 0, cap: 0, job: 0 } },
  { def: Weapon, defaults: { range: 0, dmg: 0, rate: 1, cd: 0 } },
  { def: Kind, defaults: { kind: 0 } },
]);

/** A harvester or a fighter: a small CSS shape that follows its `Pos`. The systems move `Pos`, the actor copies it. */
export const UnitActor = defineActor(UnitPrefab, (props: UnitProps) => {
  const id = useEntityId();
  const transform = useTransform();
  const html = useHTML("units", String(id));
  const pos = useComponent(Pos);
  const kind = useComponent(Kind);
  const team = useComponent(Team);
  const hp = useComponent(Hp);
  const move = useComponent(Move);
  const carrier = useComponent(Carrier);
  const weapon = useComponent(Weapon);
  let node: HTMLElement | null = null;
  let ticks = 0;
  onStart(() => {
    // The spawn props do not reach the prefab components by themselves (README Frictions, 4): set them here.
    pos.$set({ x: props.x, y: props.y });
    move.$set({ tx: props.tx, ty: props.ty, speed: props.speed, mode: props.mode });
    team.$set({ side: props.side });
    hp.$set({ hp: props.hp, max: props.max });
    carrier.$set({ cap: props.cap });
    weapon.$set({ range: props.range, dmg: props.dmg, rate: props.rate });
    kind.$set({ kind: props.kind });
    html.mount(`<div class="rts-u" data-rts-id="${id}"></div>`);
    html.follow(id);
    transform.setPosition(pos.x, pos.y);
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
