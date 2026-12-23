/** From a paused answer to what waits for the person. */
import { pendingTimelineInterrupts, type RunTimeline } from "@/core";

import type { WaitingItem } from "./types";

/** Whose pause it is: an answer's, or that of a task in the background, which has a name. */
type Paused = {
  id: string;
  task?: string;
  timeline: RunTimeline | null | undefined;
  conversationId: string;
};

/**
 * What it waits for, in the order it asked. An item that was here before stays the
 * same one, with what the person has already said to it.
 */
export function waitingIn(
  { id: runId, task, timeline, conversationId }: Paused,
  before: WaitingItem[],
  isSent: (interruptId: string) => boolean,
): WaitingItem[] {
  return pendingTimelineInterrupts(timeline)
    .filter((interrupt) => !isSent(interrupt.id))
    .map(({ id: interruptId, threadId, content, questions }): WaitingItem => {
      // Two answers may name their pauses alike.
      const id = `${runId}.${interruptId}`;
      const known = before.find((item) => item.id === id);
      if (known) return known;
      const where = { id, conversationId, runId, task, interruptId, threadId };
      return questions && questions.length > 0
        ? { ...where, kind: "question", questions, given: [] }
        : { ...where, kind: "approval", content };
    });
}
