import { expect, test } from "@playwright/test";
import { emit } from "@gwenjs/core";
import { startScenes } from "@gwenjs/core/bootstrap";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { createRealEngine } from "@gwenjs/core/testing";
import navigation from "../src/plugins/navigation";

// A boot-level test, no browser: the real engine and navigator, the game's navigation plugin, and four scenes that
// carry the game's scene names. The level scenes of the game need the DOM renderer and physics, these do not.

/** Emits `level:complete` twice in the first frame of its scene: the flag touched twice. */
const DoubleFlag = defineSystem("DoubleFlag", (coins: number) => {
  let sent = false;
  onUpdate(() => {
    if (sent) return;
    sent = true;
    emit("level:complete", coins);
    emit("level:complete", coins);
  });
});

test("two level:complete in one frame enter the next level once", async () => {
  const entered: { scene: string; coins: unknown }[] = [];
  const level = (name: "Level1" | "Level2" | "Level3", emits: boolean) =>
    defineScene(name, () => {
      if (emits) useSystem(DoubleFlag(7));
      onEnter((params) => {
        entered.push({ scene: name, coins: params?.coins });
      });
    });
  const scenes = [level("Level1", true), level("Level2", false), level("Level3", false), defineScene("Win", () => {})];

  const handle = await createRealEngine({ variant: "light", maxEntities: 64, scenes: true });
  try {
    await handle.engine.use(navigation());
    await startScenes(
      handle.engine,
      (registry) => {
        for (const scene of scenes) registry.register(scene);
      },
      "Level1",
    );
    // The move runs at the end of the frame and awaits the scene hooks: step frames until a second scene is entered.
    await expect.poll(async () => {
      await handle.advance(1, 1 / 60);
      return entered.length;
    }).toBeGreaterThanOrEqual(2);
    // A second move (Level2 to Level3) would show in the next frames.
    await handle.advance(10, 1 / 60);

    expect(entered).toEqual([
      { scene: "Level1", coins: undefined },
      { scene: "Level2", coins: 7 },
    ]);
    expect(handle.engine.inject("scenes").current).toBe("Level2");
  } finally {
    await handle.dispose();
  }
});
