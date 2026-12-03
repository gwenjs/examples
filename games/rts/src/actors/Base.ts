import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate, useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { Hp, Kind, Pos, Team } from "../components";

export const BasePrefab = definePrefab([
  { def: Pos, defaults: { x: 0, y: 0 } },
  { def: Team, defaults: { side: 0 } },
  { def: Hp, defaults: { hp: 500, max: 500 } },
  { def: Kind, defaults: { kind: 2 } },
]);

/** A base: a big CSS block. `data-rts-hp` holds its health. */
export const BaseActor = defineActor(BasePrefab, (props: { x: number; y: number; side: number; hp: number; max: number; kind: number }) => {
  const id = useEntityId();
  const transform = useTransform();
  const html = useHTML("units", String(id));
  const pos = useComponent(Pos);
  const team = useComponent(Team);
  const hp = useComponent(Hp);
  let node: HTMLElement | null = null;
  onStart(() => {
    pos.$set({ x: props.x, y: props.y });
    team.$set({ side: props.side });
    hp.$set({ hp: props.hp, max: props.max });
    html.mount(`<div class="rts-base" data-rts-id="${id}" data-rts-base="${team.side === 0 ? "player" : "enemy"}"><i></i></div>`);
    html.follow(id);
    transform.setPosition(pos.x, pos.y);
  });
  onUpdate(() => {
    node ??= document.querySelector<HTMLElement>(`[data-rts-id="${id}"]`);
    node?.setAttribute("data-rts-hp", String(Math.max(0, Math.round(hp.hp))));
  });
});
