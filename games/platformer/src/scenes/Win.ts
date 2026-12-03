import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, onExit } from "@gwenjs/core/scene";
import { Banner } from "../actors/Banner";

export const Win = defineScene("Win", () => {
  const banner = useActor(Banner);
  onEnter((params) => {
    banner.spawnOnce({ coins: Number(params?.coins ?? 0) });
  });
  onExit(() => {
    banner.despawnAll();
  });
});
