import { useHook, withAsyncContext } from "@gwenjs/core";
import { useActor, useLayout, type LayoutDefinition, type PlaceHandle } from "@gwenjs/core/actor";
import { onEnter } from "@gwenjs/core/scene";
import { useStore } from "@gwenjs/core/store";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Flag } from "../actors/Flag";
import { Hud } from "../actors/Hud";
import { Mover } from "../actors/Mover";
import { Player } from "../actors/Player";
import { Run } from "../store";
import type { LevelDef } from "./data";

/** The body of every level scene: build the level on enter, restart on a fall. Leaving the scene despawns it all. */
export function useLevel(level: LevelDef, layoutDef: LayoutDefinition<Record<string, PlaceHandle<unknown>>>): void {
  const layout = useLayout(layoutDef, { lazy: true });
  const run = useStore(Run);
  const player = useActor(Player);
  const hud = useActor(Hud);
  // The layout spawns these: an actor has to be registered with `useActor` before anything can spawn it.
  useActor(Block);
  useActor(Mover);
  useActor(Coin);
  useActor(Flag);
  let active = false;
  let startCoins = 0;

  // A scene store is found through the scope of the caller, and an `await` loses the scope: the awaits sit in
  // `onEnter` (the Vite plugin restores the scope after each one) and in `withAsyncContext`, and what follows
  // them is this function.
  function spawnRun(): void {
    run.coins = startCoins;
    hud.spawnOnce({ level: level.level });
    player.spawnOnce();
    active = true;
  }

  onEnter(async (params) => {
    // The coins of the previous level come with the navigation params.
    startCoins = Number(params?.coins ?? 0);
    await layout.load();
    spawnRun();
  });
  // A fall restarts the level, with the coins it started with.
  useHook(
    "level:fell",
    withAsyncContext(async () => {
      if (!active) return;
      active = false;
      player.despawnAll();
      hud.despawnAll();
      await layout.dispose();
      await layout.load();
      spawnRun();
    }),
  );
}
