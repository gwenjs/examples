import { useHook } from "@gwenjs/core";
import { defineSystem } from "@gwenjs/core/system";
import { useSound } from "@gwenjs/audio";

const RATE = 22050;

/** A generated blip: a sine that slides from `from` to `to` Hz and fades out. No audio file. */
function blip(from: number, to: number, seconds: number): AudioBuffer {
  const length = Math.floor(RATE * seconds);
  const buffer = new AudioBuffer({ length, sampleRate: RATE, numberOfChannels: 1 });
  const data = buffer.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / length;
    phase += (2 * Math.PI * (from + (to - from) * t)) / RATE;
    data[i] = Math.sin(phase) * (1 - t) * 0.4;
  }
  return buffer;
}

/** Plays a Web Audio blip on the `sfx` bus for each game event. */
export const SoundSystem = defineSystem(() => {
  if (typeof AudioBuffer === "undefined") return;
  const play = (from: number, to: number, seconds: number) => {
    const sound = useSound(blip(from, to, seconds), { bus: "sfx" });
    return () => sound.play();
  };
  const coin = play(660, 990, 0.15);
  const hit = play(220, 110, 0.08);
  const spawned = play(330, 440, 0.12);
  const destroyed = play(160, 60, 0.25);
  const won = play(440, 880, 0.6);
  const lost = play(300, 80, 0.7);
  useHook("rts:deposit", coin);
  useHook("rts:hit", hit);
  useHook("rts:spawned", spawned);
  useHook("rts:destroyed", destroyed);
  useHook("rts:won", won);
  useHook("rts:lost", lost);
});
