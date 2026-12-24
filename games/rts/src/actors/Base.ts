import { defineActor, definePrefab, onStart, useEntityId } from "@gwenjs/core/actor";
import { onUpdate, useComponent } from "@gwenjs/core/system";
import { useHTML } from "@gwenjs/renderer-html";
import { Hp, Kind, Pos, Team } from "../components";

/** The spawn props of a base: the `init` of `BasePrefab` writes them in the components. */
export type BaseProps = { x: number; y: number; side: number; hp: number; max: number };

export const BasePrefab = definePrefab([Pos, Team, Hp, { def: Kind, defaults: { kind: 2 } }], {
  init: (p: BaseProps, set) => {
    set(Pos, { x: p.x, y: p.y });
    set(Team, { side: p.side });
    set(Hp, { hp: p.hp, max: p.max });
    set.at(p.x, p.y);
  },
});

/** A base: a big CSS block. `data-rts-hp` holds its health. */
export const BaseActor = defineActor(BasePrefab, () => {
  const id = useEntityId();
  const html = useHTML("units", String(id));
  const team = useComponent(Team);
  const hp = useComponent(Hp);
  let node: HTMLElement | null = null;
  onStart(() => {
    html.mount(`<div class="rts-base" data-rts-id="${id}" data-rts-base="${team.side === 0 ? "player" : "enemy"}"><i></i></div>`);
    html.follow(id);
  });
  onUpdate(() => {
    node ??= document.querySelector<HTMLElement>(`[data-rts-id="${id}"]`);
    node?.setAttribute("data-rts-hp", String(Math.max(0, Math.round(hp.hp))));
  });
});
