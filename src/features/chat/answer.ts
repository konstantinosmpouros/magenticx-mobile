/** What an answer comes to for the reader, beyond its blocks. */
import {
  answerText,
  pendingTimelineInterrupts,
  replaceCitationMarkers,
  type RunTimeline,
  type TimelineBlock,
} from "@/core";
import type { AgentMessage, ChatMessage } from "@/shared/workspace";

/** The marks an agent leaves for its sources, until the app draws the sources themselves. */
export const withoutMarks = (text: string) => replaceCitationMarkers(text, () => "");

/** A message as plain words: to copy, to look into, to read aloud. */
export const wordsOf = (message: ChatMessage): string =>
  message.role === "user" ? message.text : withoutMarks(answerText(message));

/** Results the app does not draw yet. */
const ELSEWHERE: TimelineBlock["kind"][] = ["artifact", "workflow_build", "research"];

/** There is something of it to see on the screen. */
export const isDrawn = (block: TimelineBlock): boolean => {
  if (block.kind === "thinking") return block.items.some(({ kind }) => kind === "tool");
  if (block.kind === "content") return block.text.trim() !== "";
  return block.kind === "chart" || block.kind === "user_interjection";
};

export type AnswerNote =
  "chat.thinking" | "chat.answerFailed" | "chat.answerStopped" | "chat.moreOnComputer";

/** The one line under an answer that the reader has to know, or none. */
export function noteOf({ timeline, running }: AgentMessage): AnswerNote | null {
  if (running) {
    // Then a card of its own says what it waits for.
    if (pendingTimelineInterrupts(timeline).length > 0) return null;
    return timeline.blocks.some(isDrawn) ? null : "chat.thinking";
  }
  if (timeline.terminalStatus === "failed") return "chat.answerFailed";
  if (timeline.terminalStatus === "cancelled") return "chat.answerStopped";
  return timeline.blocks.some(({ kind }) => ELSEWHERE.includes(kind))
    ? "chat.moreOnComputer"
    : null;
}

/** Work in steps: the one being done, and how many there are. */
export type RunningJob = { step: string; done: number; total: number };

/** How far the agent has come in the plan it made for this answer. */
export function jobOf({ plan }: RunTimeline): RunningJob | null {
  const now = plan?.items.findIndex(({ status }) => status === "in_progress") ?? -1;
  if (!plan || now < 0) return null;
  return { step: plan.items[now].content, done: now + 1, total: plan.items.length };
}
