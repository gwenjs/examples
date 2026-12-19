import { useHook } from "@gwenjs/core";
import { useActor, useLayout, type LayoutDefinition, type PlaceHandle } from "@gwenjs/core/actor";
import { onEnter, onExit } from "@gwenjs/core/scene";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Flag } from "../actors/Flag";
import { Hud } from "../actors/Hud";
import { Mover } from "../actors/Mover";
import { Player } from "../actors/Player";
import type { LevelDef } from "./data";

/** The body of every level scene: build the level on enter, tear it down on exit, restart on a fall. */
export function useLevel(level: LevelDef, layoutDef: LayoutDefinition<Record<string, PlaceHandle<unknown>>>): void {
  const layout = useLayout(layoutDef, { lazy: true });
  const player = useActor(Player);
  const hud = useActor(Hud);
  // The layout spawns these: an actor has to be registered with `useActor` before anything can spawn it.
  useActor(Block);
  useActor(Mover);
  useActor(Coin);
  useActor(Flag);
  let active = false;
  let startCoins = 0;

  async function build(): Promise<void> {
    await layout.load();
    hud.spawnOnce({ level: level.level, coins: startCoins });
    player.spawnOnce();
    active = true;
  }

  async function tearDown(): Promise<void> {
    active = false;
    player.despawnAll();
    hud.despawnAll();
    // `layout.dispose()` alone destroys the entities in bulk, without the `entity:destroy` hook: the
    // physics bodies would stay in the world (see README, Frictions). Despawn each placed actor first.
    for (const placed of Object.values(layout.refs)) placed.despawn();
    await layout.dispose();
  }

  onEnter(async (params) => {
    // The coins of the previous level come with the navigation params.
    startCoins = Number(params?.coins ?? 0);
    await build();
  });
  onExit(async () => {
    await tearDown();
  });
  // A fall restarts the level, with the coins it started with.
  useHook("level:fell", async () => {
    if (!active) return;
    await tearDown();
    await build();
  });
}
