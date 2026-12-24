import { defineStore } from "@gwenjs/core/store";

/** The coins of the run on this level. A new entry of the level scene starts it again. */
export const Run = defineStore("run", () => ({ coins: 0 }), { scope: "scene" });
