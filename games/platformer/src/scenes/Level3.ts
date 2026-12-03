import { defineScene } from "@gwenjs/core/scene";
import { level3 } from "../levels/data";
import { Level3Layout } from "../levels/layouts";
import { useLevel } from "../levels/use-level";

export const Level3 = defineScene("Level3", () => {
  useLevel(level3, Level3Layout);
});
