let context: AudioContext | undefined;

/** A short tone made with Web Audio. Silent when the browser refuses an audio context. */
export function beep(frequency: number, milliseconds: number): void {
  try {
    context ??= new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const end = context.currentTime + milliseconds / 1000;
    oscillator.type = "square";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.04, context.currentTime);
    gain.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(end);
  } catch {
    // No audio: the game stays playable.
  }
}
