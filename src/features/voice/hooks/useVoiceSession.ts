/** The voice conversation's phase. It plays the sample in a loop until the app is connected to the platform. */
import { useEffect, useState } from "react";

export type VoicePhase = "listening" | "thinking" | "speaking";

const TURN: { phase: VoicePhase; ms: number }[] = [
  { phase: "listening", ms: 2600 },
  { phase: "thinking", ms: 1600 },
  { phase: "speaking", ms: 6000 },
];

export function useVoiceSession() {
  const [turn, setTurn] = useState(0);
  const [muted, setMuted] = useState(false);
  const { phase, ms } = TURN[turn];
  useEffect(() => {
    // Muted, nobody is speaking to it: the turn waits.
    if (muted) return;
    const timer = setTimeout(() => setTurn((now) => (now + 1) % TURN.length), ms);
    return () => clearTimeout(timer);
  }, [muted, ms, turn]);
  return { phase, muted, toggleMute: () => setMuted((now) => !now) };
}
