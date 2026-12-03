import { defineComponent, Types } from "@gwenjs/core";

/** The cell of an entity on the grid. The only position the rules read and write. */
export const GridPos = defineComponent({
  name: "GridPos",
  schema: { col: Types.i32, row: Types.i32 },
});

export const WallTag = defineComponent({ name: "WallTag", schema: {} });
export const TargetTag = defineComponent({ name: "TargetTag", schema: {} });
export const BoxTag = defineComponent({ name: "BoxTag", schema: {} });
export const PlayerTag = defineComponent({ name: "PlayerTag", schema: {} });
