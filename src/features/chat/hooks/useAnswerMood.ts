/** The pet's mood in a conversation: thinks while it works, waits while it needs the person, talks while it writes, glad for a moment when done. */
import { useEffect, useState } from "react";

import { pendingTimelineInterrupts, type CompanionState } from "@/core";
import type { ChatMessage } from "@/shared/workspace";

const GLAD_MS = 2000;

export function useAnswerMood(messages: ChatMessage[]): CompanionState {
  const last = messages.at(-1);
  const answering = last?.role === "assistant" && last.running;
  const running = answering || (last?.role === "user" && last.sending === true);
  const waiting = answering && pendingTimelineInterrupts(last.timeline).length > 0;
  const writing = answering && last.timeline.blocks.at(-1)?.kind === "content";
  const [wasRunning, setWasRunning] = useState(false);
  const [glad, setGlad] = useState(false);
  // Adjusted while rendering, not in an effect: the change of `running` is the event.
  if (running !== wasRunning) {
    setWasRunning(running);
    setGlad(last?.role === "assistant" && last.timeline.terminalStatus === "completed");
  }
  useEffect(() => {
    if (!glad) return;
    const timer = setTimeout(() => setGlad(false), GLAD_MS);
    return () => clearTimeout(timer);
  }, [glad]);
  if (waiting) return "idle";
  if (writing) return "speaking";
  if (running) return "thinking";
  return glad ? "happy" : "idle";
}
