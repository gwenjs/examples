import { defineScene } from "@gwenjs/core/scene";
import { useLevel } from "../level";

export const Level1Scene = defineScene("level1", () => useLevel(0));
