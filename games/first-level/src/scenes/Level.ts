import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { Block } from "../actors/Block";
import { Coin } from "../actors/Coin";
import { Enemy } from "../actors/Enemy";
import { Hero } from "../actors/Hero";
import { Platform } from "../actors/Platform";
import { ScoreText } from "../actors/ScoreText";
import { FLOOR_TOP, START } from "../units";

export const Level = defineScene("Level", () => {
  const hero = useActor(Hero);
  const block = useActor(Block);
  const platform = useActor(Platform);
  const coin = useActor(Coin);
  const enemy = useActor(Enemy);
  const score = useActor(ScoreText);
  onEnter(() => {
    hero.spawn({ at: [START[0], START[1]] });
    block.spawn({ name: "floor", w: 1280, h: 80 }, { at: [0, FLOOR_TOP + 40] });
    block.spawn({ name: "left wall", w: 40, h: 720 }, { at: [-620, 0] });
    block.spawn({ name: "right wall", w: 40, h: 720 }, { at: [620, 0] });
    platform.spawn({ at: [-280, 230] });
    coin.spawn({ at: [-100, 285] });
    enemy.spawn({ at: [270, 279] });
    score.spawn();
  });
});
