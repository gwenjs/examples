import { defineComponent, Types } from "@gwenjs/core";

// Field names are distinct across components: a spawn override is one flat merge.
export const Pos = defineComponent({ name: "RtsPos", schema: { x: Types.f32, y: Types.f32 }, defaults: { x: 0, y: 0 } });
/** `mode` 0 = idle, 1 = walking to (tx, ty), 2 = walking there on a player order (an armed unit does not stop to shoot). */
export const Move = defineComponent({
  name: "RtsMove",
  schema: { tx: Types.f32, ty: Types.f32, speed: Types.f32, mode: Types.u32 },
  defaults: { tx: 0, ty: 0, speed: 100, mode: 0 },
});
/** `side` 0 = player, 1 = enemy. */
export const Team = defineComponent({ name: "RtsTeam", schema: { side: Types.u32 }, defaults: { side: 0 } });
export const Hp = defineComponent({ name: "RtsHp", schema: { hp: Types.f32, max: Types.f32 }, defaults: { hp: 40, max: 40 } });
/** `cap` 0 = not a harvester. `job`: 0 none, 1 to the field, 2 harvesting, 3 back to the base. */
export const Carrier = defineComponent({
  name: "RtsCarrier",
  schema: { load: Types.f32, cap: Types.f32, job: Types.u32 },
  defaults: { load: 0, cap: 0, job: 0 },
});
/** `dmg` 0 = unarmed. `cd` counts down to the next shot. */
export const Weapon = defineComponent({
  name: "RtsWeapon",
  schema: { range: Types.f32, dmg: Types.f32, rate: Types.f32, cd: Types.f32 },
  defaults: { range: 0, dmg: 0, rate: 1, cd: 0 },
});
/** 0 harvester, 1 fighter, 2 base. */
export const Kind = defineComponent({ name: "RtsKind", schema: { kind: Types.u32 }, defaults: { kind: 0 } });
