import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { GameOverView } from "../actors/GameOverView";
import { ConfirmSystem } from "../systems/ConfirmSystem";

export const GameOverScene = defineScene("GameOver", () => {
  const view = useActor(GameOverView);
  useSystem(ConfirmSystem("nav:restart", 0.6));
  onEnter((params) => {
    // The score and the result of the run that ended: the Game scene (and its store) is gone.
    view.spawnOnce({ score: Number(params?.score ?? 0), result: params?.result === "won" ? "won" : "lost" });
  });
});
