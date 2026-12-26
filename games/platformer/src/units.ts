/** Pixels per metre: the default of physics2d. The game runs in pixels, only the level data is in metres. */
export const PX = 50;

/** Gravity, px/s². y points down. */
export const GRAVITY = 30 * PX;

/** Vertical position of the camera, in pixels: the ground sits in the lower half of the screen. */
export const CAMERA_Y = -120;

/** A body that falls below this line (y points down) is lost: the level restarts. */
export const KILL_Y = 12 * PX;
