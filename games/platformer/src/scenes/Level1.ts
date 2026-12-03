import { defineScene } from "@gwenjs/core/scene";
import { level1 } from "../levels/data";
import { Level1Layout } from "../levels/layouts";
import { useLevel } from "../levels/use-level";

export const Level1 = defineScene("Level1", () => {
  useLevel(level1, Level1Layout);
});
