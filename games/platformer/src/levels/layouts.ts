import { defineLayout, placeActor, type PlaceHandle } from "@gwenjs/core/actor";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Flag } from "../actors/Flag";
import { Mover } from "../actors/Mover";
import { PX } from "../units";
import { level1, level2, level3, type LevelDef } from "./data";

/** The level data in pixels. This is the only place that converts it. */
function inPixels(level: LevelDef): Omit<LevelDef, "level"> {
  const at = ({ x, y }: { x: number; y: number }) => ({ x: x * PX, y: y * PX });
  const box = (def: { x: number; y: number; w: number; h: number }) => ({ ...at(def), w: def.w * PX, h: def.h * PX });
  return {
    blocks: level.blocks.map((def) => ({ ...def, ...box(def) })),
    movers: level.movers.map((def) => ({ ...box(def), dx: def.dx * PX, dy: def.dy * PX, speed: def.speed * PX })),
    coins: level.coins.map(at),
    flag: at(level.flag),
  };
}

/** Places every block, platform, coin and the flag of a level. Every handle is returned, as the `refs` of the layout. */
function layoutOf(level: LevelDef) {
  const { blocks, movers, coins, flag } = inPixels(level);
  return defineLayout(() => {
    const placed: Record<string, PlaceHandle<unknown>> = {};
    const add = (handle: PlaceHandle<unknown>): void => {
      placed[`p${Object.keys(placed).length}`] = handle;
    };
    for (const block of blocks) add(placeActor(Block, { at: [block.x, block.y], props: block }));
    for (const mover of movers) add(placeActor(Mover, { at: [mover.x, mover.y], props: mover }));
    for (const coin of coins) add(placeActor(Coin, { at: [coin.x, coin.y], props: coin }));
    add(placeActor(Flag, { at: [flag.x, flag.y], props: flag }));
    return placed;
  });
}

export const Level1Layout = layoutOf(level1);
export const Level2Layout = layoutOf(level2);
export const Level3Layout = layoutOf(level3);
