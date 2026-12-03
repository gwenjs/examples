import { emit } from "@gwenjs/core";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { usePlayer } from "@gwenjs/input";
import { actions } from "../input";

/**
 * Emits `event` when the confirm action (Enter, gamepad button A) is pressed: the title and the game over screens.
 * `ignoreSeconds` is how long the screen ignores the button after it appears, so that a player who is still
 * firing (the same gamepad button) does not skip the game over screen by accident.
 */
export const ConfirmSystem = defineSystem("ConfirmSystem", (event: "nav:start" | "nav:restart", ignoreSeconds: number) => {
  const player = usePlayer(0);
  let waited = 0;

  onUpdate((dt) => {
    waited += dt;
    if (waited >= ignoreSeconds && player.action(actions.Confirm).isJustTriggered) {
      waited = 0;
      emit(event);
    }
  });
});
