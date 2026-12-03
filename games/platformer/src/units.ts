/** Pixels per metre. Physics runs in metres, the DOM in pixels. One metre is the size of the player. */
export const PX = 50;

/** Vertical position of the camera, in pixels: the ground sits in the lower half of the screen. */
export const CAMERA_Y = -120;

/** A body that falls below this line (metres, y points down) is lost: the level restarts. */
export const KILL_Y = 12;
