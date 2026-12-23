/** How loud the person is right now, 0..1: for the ring around the microphone and for who listens. */
import { makeMutable, withTiming } from "react-native-reanimated";

export const voiceLevel = makeMutable(0);

type Listener = (level: number) => void;
const listeners = new Set<Listener>();

/** Speech at arm's length is about 0.1 on the microphone's own scale. */
const GAIN = 7;
/** The hum of a room, which would keep the ring, and the whole screen with it, moving for nothing. */
const HUM = 0.08;
/** Where the ring is, or is on its way to. */
let shown = 0;

export function showLoudness(loudness: number): void {
  const heard = Math.min(1, loudness * GAIN);
  const level = heard < HUM ? 0 : heard;
  if (level !== shown) voiceLevel.set(withTiming(level, { duration: 110 }));
  shown = level;
  listeners.forEach((listener) => listener(level));
}

/** Told about ten times a second while the microphone is open. */
export function onVoiceLevel(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
