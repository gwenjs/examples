import { defineActor, definePrefab, onStart, useEntityId, useTransform } from "@gwenjs/core/actor";
import { onUpdate } from "@gwenjs/core/system";
import { Keys, useKeyboard } from "@gwenjs/input";
import { useHTML } from "@gwenjs/renderer-html";

/** Pixels per second. */
const SPEED = 200;

/** A red square, drawn as a DOM element, that the arrow keys move. */
export const Square = defineActor(definePrefab([]), () => {
  const transform = useTransform();
  const id = useEntityId();
  const html = useHTML("hud", String(id));
  const keyboard = useKeyboard();
  onStart(() => {
    html.mount('<div data-hello-square style="width:32px;height:32px;background:#e33"></div>');
    html.follow(id);
  });
  onUpdate((dt) => {
    const dx = Number(keyboard.isPressed(Keys.ArrowRight)) - Number(keyboard.isPressed(Keys.ArrowLeft));
    const dy = Number(keyboard.isPressed(Keys.ArrowDown)) - Number(keyboard.isPressed(Keys.ArrowUp));
    const { x, y } = transform.worldRaw;
    // The arrow keys do not move the square yet.
    void [x, y, dx, dy, dt, SPEED];
  });
});
