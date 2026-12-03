/** Size of the play field, in pixels. The Playwright viewport has the same size. */
export const WIDTH = 800;
export const HEIGHT = 600;

/** Pixels per metre: physics2d works in metres, the DOM in pixels (50 is the default of the package). */
export const PPM = 50;

export const INITIAL_LIVES = 3;
/** Seconds during which the ship cannot lose a life after a hit. */
export const INVULNERABLE_SECONDS = 0.5;
