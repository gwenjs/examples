import { defineLayout, placeActor, type PlaceHandle } from "@gwenjs/core/actor";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Flag } from "../actors/Flag";
import { Mover } from "../actors/Mover";
import { PX } from "../units";
import { level1, level2, level3, type LevelDef } from "./data";

/**
 * Places every block, platform, coin and the flag of a level. `at` is in pixels, props in metres.
 * A platform is the exception: its body starts at the pose of its transform, so its `at` is in metres.
 * Every handle is returned, as the `refs` of the layout.
 */
function layoutOf(level: LevelDef) {
  return defineLayout(() => {
    const placed: Record<string, PlaceHandle<unknown>> = {};
    const add = (handle: PlaceHandle<unknown>): void => {
      placed[`p${Object.keys(placed).length}`] = handle;
    };
    for (const block of level.blocks) add(placeActor(Block, { at: [block.x * PX, block.y * PX], props: block }));
    for (const mover of level.movers) add(placeActor(Mover, { at: [mover.x, mover.y], props: mover }));
    for (const coin of level.coins) add(placeActor(Coin, { at: [coin.x * PX, coin.y * PX], props: coin }));
    add(placeActor(Flag, { at: [level.flag.x * PX, level.flag.y * PX], props: level.flag }));
    return placed;
  });
}

export const Level1Layout = layoutOf(level1);
export const Level2Layout = layoutOf(level2);
export const Level3Layout = layoutOf(level3);
