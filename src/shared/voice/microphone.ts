/**
 * The microphone, one spoken turn at a time: it finds where the person starts and where
 * they stop, gives the turn and closes.
 *
 * It is never open while the app speaks. This microphone does not take the app's own
 * voice out of what it hears, and on an iPhone nothing plays while it is open.
 */
import {
  AudioModule,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  type AudioStream,
  type AudioStreamBuffer,
} from "expo-audio";

import { createTurnDetector } from "@/core";

import { showLoudness } from "./level";
import { loudness, RATE, wavOf } from "./pcm";

/** Kept from just before a turn, a tenth of a second each, so its first syllable is not cut. */
const BEFORE = 4;

let open: { stream: AudioStream; end: () => void } | null = null;

/** Whether the person allows it: only looked up, or asked when they have not said yet. */
export async function mayListen(ask: boolean): Promise<boolean> {
  if ((await getRecordingPermissionsAsync()).granted) return true;
  return ask && (await requestRecordingPermissionsAsync()).granted;
}

/** Listen until the person has said something, and give it as a WAV file's bytes. */
export async function listen(onTurn: (sound: Uint8Array) => void): Promise<void> {
  stopListening();
  // eslint-disable-next-line import/namespace -- the native module, not a namespace
  const stream = new AudioModule.AudioStream({ sampleRate: RATE, channels: 1, encoding: "int16" });
  const detector = createTurnDetector();
  let frames: Int16Array[] = [];
  let heardMs = 0;
  const onBuffer = ({ data, sampleRate }: AudioStreamBuffer) => {
    if (open?.stream !== stream) return;
    const frame = new Int16Array(data);
    // The time of the sound itself: buffers may arrive late, and several together.
    heardMs += (frame.length / sampleRate) * 1000;
    const loud = loudness(frame);
    showLoudness(loud);
    const [event] = detector.push(loud, heardMs);
    frames.push(frame);
    if (event === "end") {
      const turn = frames;
      stopListening();
      onTurn(wavOf(turn, sampleRate));
    } else if (event === "discard" || (!detector.speaking && frames.length > BEFORE)) {
      frames = frames.slice(-BEFORE);
    }
  };
  const buffers = stream.addListener("audioStreamBuffer", onBuffer);
  open = {
    stream,
    end: () => {
      buffers.remove();
      stream.stop();
      stream.release();
    },
  };
  try {
    await stream.start();
  } catch (error) {
    if (open?.stream === stream) stopListening();
    throw error;
  }
}

export function stopListening(): void {
  const now = open;
  open = null;
  if (!now) return;
  now.end();
  showLoudness(0);
}
