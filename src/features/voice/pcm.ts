/** What the microphone gives, as plain samples: 16-bit, one channel. */

/** Enough for speech, and what the platform's own voice mode sends. */
export const RATE = 16_000;

/** How loud a frame is, 0..1, on the scale the core's turn detector knows. */
export function loudness(samples: Int16Array): number {
  let sum = 0;
  for (const sample of samples) sum += (sample / 0x8000) ** 2;
  return samples.length > 0 ? Math.sqrt(sum / samples.length) : 0;
}

/** Frames one after the other as a WAV file. */
export function wavOf(frames: Int16Array[], rate: number): Uint8Array {
  const length = frames.reduce((sum, frame) => sum + frame.length, 0) * 2;
  const bytes = new Uint8Array(44 + length);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) =>
    [...value].forEach((letter, index) => view.setUint8(at + index, letter.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, length, true);
  let at = 44;
  for (const frame of frames)
    for (const sample of frame) {
      view.setInt16(at, sample, true);
      at += 2;
    }
  return bytes;
}
