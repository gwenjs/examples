import { useHook } from "@gwenjs/core";
import { definePlugin } from "@gwenjs/kit/plugin";

/** Short synthesised beeps for the game hooks. No audio file. */
export default definePlugin(() => ({
  name: "puzzle:sound",
  setup() {
    let context: AudioContext | undefined;

    // A browser starts an AudioContext only after a user gesture.
    const unlock = (): void => {
      try {
        context ??= new AudioContext();
        void context.resume();
      } catch {
        context = undefined;
      }
    };
    window.addEventListener("keydown", unlock);
    window.addEventListener("pointerdown", unlock);
    useHook("engine:stop", () => {
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("pointerdown", unlock);
      void context?.close();
    });

    const beep = (frequency: number, seconds: number, type: OscillatorType, delay = 0): void => {
      if (!context) return;
      try {
        const start = context.currentTime + delay;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.06, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + seconds);
      } catch {
        // A sound that fails must never stop the game.
      }
    };

    useHook("puzzle:moved", (_moves, pushed) => beep(pushed ? 180 : 300, 0.07, "square"));
    useHook("puzzle:undone", () => beep(140, 0.1, "triangle"));
    useHook("puzzle:restarted", () => beep(110, 0.18, "triangle"));
    useHook("puzzle:solved", () => {
      [392, 494, 587, 784].forEach((frequency, i) => beep(frequency, 0.14, "sine", i * 0.1));
    });
  },
}));
