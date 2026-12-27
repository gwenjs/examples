import { defineStore } from "@gwenjs/core/store";

export const Score = defineStore("score", () => ({ coins: 0 }), { scope: "scene" });
