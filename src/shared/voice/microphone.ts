/**
 * The microphone. In a call it takes one spoken turn at a time: it finds where the person
 * starts and where they stop, gives the turn and closes. For a message that is said
 * instead of written it stays open until the person is done.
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

/** Open it, and hand over what it hears as it comes. Whoever opened it before is done. */
async function openWith(hear: (frame: Int16Array, rate: number) => void): Promise<void> {
  stopListening();
  // eslint-disable-next-line import/namespace -- the native module, not a namespace
  const stream = new AudioModule.AudioStream({ sampleRate: RATE, channels: 1, encoding: "int16" });
  const onBuffer = ({ data, sampleRate }: AudioStreamBuffer) => {
    if (open?.stream === stream) hear(new Int16Array(data), sampleRate);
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

/** Listen until the person has said something, and give it as a WAV file's bytes. */
export async function listen(onTurn: (sound: Uint8Array) => void): Promise<void> {
  const detector = createTurnDetector();
  let frames: Int16Array[] = [];
  let heardMs = 0;
  await openWith((frame, rate) => {
    // The time of the sound itself: buffers may arrive late, and several together.
    heardMs += (frame.length / rate) * 1000;
    const loud = loudness(frame);
    showLoudness(loud);
    const [event] = detector.push(loud, heardMs);
    frames.push(frame);
    if (event === "end") {
      const turn = frames;
      stopListening();
      onTurn(wavOf(turn, rate));
    } else if (event === "discard" || (!detector.speaking && frames.length > BEFORE)) {
      frames = frames.slice(-BEFORE);
    }
  });
}

/** Keep everything until the person says it is enough. Gives how to stop, which gives the sound. */
export async function record(): Promise<() => Uint8Array | null> {
  const frames: Int16Array[] = [];
  let rate = RATE;
  await openWith((frame, its) => {
    rate = its;
    showLoudness(loudness(frame));
    frames.push(frame);
  });
  return () => {
    stopListening();
    return frames.length > 0 ? wavOf(frames, rate) : null;
  };
}

export function stopListening(): void {
  const now = open;
  open = null;
  if (!now) return;
  now.end();
  showLoudness(0);
}
