import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Enemy } from "../actors/Enemy";
import { Platform } from "../actors/Platform";
import { ScoreText } from "../actors/ScoreText";
import { Respawn } from "../systems/Respawn";
import { FLOOR_TOP } from "../units";

export const Level = defineScene("Level", () => {
  const block = useActor(Block);
  const platform = useActor(Platform);
  const coin = useActor(Coin);
  const enemy = useActor(Enemy);
  const score = useActor(ScoreText);
  useSystem(Respawn()); // the hero is spawned by `Respawn`
  onEnter(() => {
    block.spawn({ name: "floor", w: 1280, h: 80 }, { at: [0, FLOOR_TOP + 40] });
    block.spawn({ name: "left wall", w: 40, h: 720 }, { at: [-620, 0] });
    block.spawn({ name: "right wall", w: 40, h: 720 }, { at: [620, 0] });
    platform.spawn({ at: [-280, 230] });
    coin.spawn({ at: [-100, 285] });
    enemy.spawn({ at: [270, 279] });
    score.spawn();
  });
});
