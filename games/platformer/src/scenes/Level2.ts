import { defineScene } from "@gwenjs/core/scene";
import { level2 } from "../levels/data";
import { Level2Layout } from "../levels/layouts";
import { useLevel } from "../levels/use-level";

export const Level2 = defineScene("Level2", () => {
  useLevel(level2, Level2Layout);
});
