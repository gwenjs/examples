import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { Square } from "../actors/Square";

export const GameScene = defineScene("Game", () => {
  const square = useActor(Square);
  onEnter(() => {
    square.spawnOnce();
  });
});
