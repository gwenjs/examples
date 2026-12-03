import { defineScene } from "@gwenjs/core/scene";
import { useLevel } from "../level";

export const Level2Scene = defineScene("level2", () => useLevel(1));
