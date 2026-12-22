/** From a paused answer to what waits for the person. */
import { pendingTimelineInterrupts, type InferenceRun } from "@/core";

import type { WaitingItem } from "./types";

/**
 * What this answer waits for, in the order it asked. An item that was here before
 * stays the same one, with what the person has already said to it.
 */
export function waitingIn(
  run: InferenceRun,
  conversationId: string,
  before: WaitingItem[],
  isSent: (interruptId: string) => boolean,
): WaitingItem[] {
  return pendingTimelineInterrupts(run.timeline)
    .filter((interrupt) => !isSent(interrupt.id))
    .map(({ id: interruptId, threadId, content, questions }): WaitingItem => {
      // Two answers may name their pauses alike.
      const id = `${run.id}.${interruptId}`;
      const known = before.find((item) => item.id === id);
      if (known) return known;
      const where = { id, conversationId, runId: run.id, interruptId, threadId };
      return questions && questions.length > 0
        ? { ...where, kind: "question", questions, given: [] }
        : { ...where, kind: "approval", content };
    });
}
