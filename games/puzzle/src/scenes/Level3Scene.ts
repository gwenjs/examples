import { defineScene } from "@gwenjs/core/scene";
import { useLevel } from "../level";

export const Level3Scene = defineScene("level3", () => useLevel(2));
