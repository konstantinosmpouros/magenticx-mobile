/** How loud the person is right now, 0..1: for the ring around the microphone and for who listens. */
import { makeMutable, withTiming } from "react-native-reanimated";

export const voiceLevel = makeMutable(0);

type Listener = (level: number) => void;
const listeners = new Set<Listener>();

/** Speech at arm's length is about 0.1 on the microphone's own scale. */
const GAIN = 7;

export function showLoudness(loudness: number): void {
  const level = Math.min(1, loudness * GAIN);
  voiceLevel.set(withTiming(level, { duration: 110 }));
  listeners.forEach((listener) => listener(level));
}

/** Told about ten times a second while the microphone is open. */
export function onVoiceLevel(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
