// The `audio` key of gwen.config.ts is not typed by @gwenjs/audio: its `augment.d.ts` is not in the package exports (see README, Frictions).
declare module "@gwenjs/schema" {
  interface GwenModuleOptions {
    audio?: { buses?: Record<string, { volume?: number; muted?: boolean }> };
  }
}

const SAMPLE_RATE = 22_050;

interface Voice {
  /** Seconds. */
  duration: number;
  /** Start and end frequency in Hz: the pitch slides from one to the other. */
  from: number;
  to: number;
  wave: "sine" | "noise";
  volume: number;
}

/** Fills a mono AudioBuffer by code: the game ships no audio file. */
function synthesise({ duration, from, to, wave, volume }: Voice): AudioBuffer {
  const length = Math.floor(duration * SAMPLE_RATE);
  const buffer = new AudioBuffer({ length, sampleRate: SAMPLE_RATE, numberOfChannels: 1 });
  const data = buffer.getChannelData(0);
  let phase = 0;
  let seed = 12_345; // a small deterministic generator for the noise: no Math.random in the game
  for (let i = 0; i < length; i++) {
    const progress = i / length;
    phase += (2 * Math.PI * (from + (to - from) * progress)) / SAMPLE_RATE;
    let sample: number;
    if (wave === "noise") {
      seed = (seed * 1_103_515_245 + 12_345) & 0x7fff_ffff;
      sample = seed / 0x3fff_ffff - 1;
    } else {
      sample = Math.sin(phase);
    }
    data[i] = sample * volume * (1 - progress) ** 2; // fade out
  }
  return buffer;
}

export interface Sfx {
  /** The ball leaves: a low whoosh. */
  throw: AudioBuffer;
  /** A block breaks: a burst of noise. */
  crack: AudioBuffer;
  /** The wall is back: a rising chirp. */
  reset: AudioBuffer;
}

export function createSfx(): Sfx {
  return {
    throw: synthesise({ duration: 0.25, from: 220, to: 90, wave: "noise", volume: 0.35 }),
    crack: synthesise({ duration: 0.35, from: 400, to: 60, wave: "noise", volume: 0.8 }),
    reset: synthesise({ duration: 0.3, from: 300, to: 700, wave: "sine", volume: 0.4 }),
  };
}
