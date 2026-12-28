import "@gwenjs/input/augment";
import { bind, Composite2D, defineAction, defineInputContext, GamepadButtons, GamepadStick, InputPlugin, Keys } from "@gwenjs/input";

export const actions = {
  Move: defineAction("Move", { type: "axis2d" }),
  Fire: defineAction("Fire", { type: "button" }),
  Confirm: defineAction("Confirm", { type: "button" }),
};

export const GameplayContext = defineInputContext("gameplay", {
  priority: 0,
  bindings: [
    bind(actions.Move, Composite2D({ up: Keys.ArrowUp, down: Keys.ArrowDown, left: Keys.ArrowLeft, right: Keys.ArrowRight })),
    bind(actions.Move, Composite2D({ up: Keys.W, down: Keys.S, left: Keys.A, right: Keys.D })),
    bind(actions.Move, GamepadStick.Left),
    bind(actions.Fire, Keys.Space),
    bind(actions.Fire, GamepadButtons.South),
    bind(actions.Confirm, Keys.Enter),
    bind(actions.Confirm, GamepadButtons.South),
  ],
});

/** The input plugin with the gameplay context. `gwen.config.ts` declares it by file and export. */
export function GameplayInputPlugin(): ReturnType<typeof InputPlugin> {
  return InputPlugin({ contexts: { gameplay: GameplayContext }, defaultActiveContexts: ["gameplay"] });
}
