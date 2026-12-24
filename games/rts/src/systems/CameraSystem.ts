import { use2DCamera } from "@gwenjs/camera2d";
import { useStore } from "@gwenjs/core/store";
import { defineSystem, onUpdate } from "@gwenjs/core/system";
import { Keys, useKeyboard, useMouse } from "@gwenjs/input";
import { Game, WORLD, ZOOM } from "../state";

/** Pan speed in screen px per second: the same feel at every zoom. */
const PAN_SPEED = 700;
/** One wheel notch multiplies the zoom by this. */
const ZOOM_STEP = 1.15;

/** Pans with WASD / arrows, zooms with the wheel, keeps the view inside the world. `state.cam` is the camera centre; the camera zoom is the same scale (renderer-html#29). */
export const CameraSystem = defineSystem(() => {
  const state = useStore(Game);
  const camera = use2DCamera({ zoom: state.cam.zoom, position: { x: state.cam.x, y: state.cam.y } });
  const keyboard = useKeyboard();
  const mouse = useMouse();

  onUpdate((dt) => {
    const cam = state.cam;
    const left = keyboard.isPressed(Keys.A) || keyboard.isPressed(Keys.ArrowLeft);
    const right = keyboard.isPressed(Keys.D) || keyboard.isPressed(Keys.ArrowRight);
    const up = keyboard.isPressed(Keys.W) || keyboard.isPressed(Keys.ArrowUp);
    const down = keyboard.isPressed(Keys.S) || keyboard.isPressed(Keys.ArrowDown);
    cam.x += (Number(right) - Number(left)) * (PAN_SPEED * dt) / cam.zoom;
    cam.y += (Number(down) - Number(up)) * (PAN_SPEED * dt) / cam.zoom;
    // `wheel` is the number of notches since the last frame: a slow frame holds several. Up (negative) zooms in.
    cam.zoom *= ZOOM_STEP ** -mouse.wheel;
    cam.zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, cam.zoom));
    // The visible half-size in world px; the centre stays where the whole view stays in the world.
    const halfW = window.innerWidth / 2 / cam.zoom;
    const halfH = window.innerHeight / 2 / cam.zoom;
    cam.x = Math.min(WORLD.w - halfW, Math.max(halfW, cam.x));
    cam.y = Math.min(WORLD.h - halfH, Math.max(halfH, cam.y));
    camera.setPosition(cam.x, cam.y);
    camera.setZoom(cam.zoom);
  });
});
