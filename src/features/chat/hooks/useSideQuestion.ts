/**
 * The one question asked beside the conversation, also while an answer is being written. It is
 * kept nowhere but here: a new one takes its place, and closing it or leaving the conversation
 * forgets it. Once it is answered it also goes when the conversation goes on.
 */
import { useEffect, useRef, useState } from "react";

import { askSideQuestion } from "@/core";
import { attempt, type SendProblem } from "@/shared/workspace";

export type SideQuestion = {
  conversationId: string;
  question: string;
  answer?: string;
  problem?: SendProblem;
};

/** `leaf`: the last message on the screen that the platform knows. */
export function useSideQuestion(conversationId: string, leaf: string | undefined) {
  const [side, setSide] = useState<SideQuestion | null>(null);
  const request = useRef<AbortController>(undefined);
  const [was, setWas] = useState(leaf);
  // Adjusted while rendering: what was read goes with the next message, what is awaited stays.
  if (leaf !== undefined && leaf !== was) {
    setWas(leaf);
    if (side && (side.answer !== undefined || side.problem)) setSide(null);
  }
  useEffect(() => () => request.current?.abort(), [conversationId]);

  const ask = async (question: string) => {
    if (!leaf) return;
    request.current?.abort();
    const mine = new AbortController();
    request.current = mine;
    const asked = { conversationId, question };
    setSide(asked);
    const { done, problem } = await attempt((userId) =>
      askSideQuestion(userId, conversationId, { leafMessageId: leaf, question }, mine.signal),
    );
    if (!mine.signal.aborted) setSide({ ...asked, answer: done, problem });
  };
  const close = () => {
    request.current?.abort();
    setSide(null);
  };
  return { side: side?.conversationId === conversationId ? side : null, ask, close };
}
