/** What an answer comes to for the reader, beyond its blocks. */
import type { TFunction } from "i18next";

import {
  answerText,
  formatWorkedDuration,
  pendingTimelineInterrupts,
  replaceCitationMarkers,
  subagentRunStatus,
  subagentTree,
  withAgentTalk,
  type RunTimeline,
  type TimelineBlock,
  workedDurationMs,
} from "@/core";
import type { AgentMessage, ChatMessage } from "@/shared/workspace";

import { hasSteps } from "./steps";

/** Without the marks an agent leaves for its sources. */
export const withoutMarks = (text: string) => replaceCitationMarkers(text, () => "");

/** A message as plain words: to copy, to look into, to read aloud. */
export const wordsOf = (message: ChatMessage): string =>
  message.role === "user" ? message.text : withoutMarks(answerText(message));

/**
 * Where the answer that this message is a part of begins. An agent that is woken by the report of
 * a sub-agent goes on in a message of its own. To the reader all of them are one answer, with one
 * row of buttons under the last, as on the platform (`answerGroups`).
 */
export function beginningOf(messages: ChatMessage[], at: number): number {
  let first = at;
  while (first > 0 && messages[first - 1].role === "assistant") first -= 1;
  return first;
}

/** What of a timeline there is to see, in its order. What agents said to each other stands between their steps. */
export function drawnBlocks(timeline: RunTimeline, running: boolean): TimelineBlock[] {
  const { blocks } = timeline;
  const helpers = subagentTree(timeline);
  // A research has its own card: its steps and its report are in there, not beside it.
  const studies = blocks.filter((block) => block.kind === "research");
  const reports = studies.flatMap(({ documentPath, report }) => [
    documentPath,
    report?.documentPath,
  ]);
  const seen = blocks.filter((block) => {
    switch (block.kind) {
      case "thinking":
        return studies.length === 0 && hasSteps(block);
      case "content":
        return block.text.trim() !== "";
      case "artifact":
        return !reports.includes(block.path);
      case "subagent":
        // The ones it called itself are inside it. A call that was refused never was one.
        return !helpers.isNested(block) && subagentRunStatus(block, timeline, running) !== null;
      default:
        return true;
    }
  });
  return withAgentTalk(seen);
}

/** How long an agent worked, without the time it waited for the person. Nothing when nobody knows. */
export function workedFor({ timing, terminalStatus }: RunTimeline): string | null {
  // It ended well, yet a question of it was never closed: it went on without the answer, and how
  // long that took nobody wrote down.
  if (terminalStatus === "completed" && timing?.waitingSince != null) return null;
  const ms = workedDurationMs({ timing });
  return ms === null ? null : formatWorkedDuration(ms);
}

/** "Worked for 1m 12s" */
export function workedLine(timeline: RunTimeline, t: TFunction): string {
  const time = workedFor(timeline);
  return time === null
    ? t("worked.worked", { ns: "chat" })
    : `${t("worked.workedFor", { ns: "chat" })} ${time}`;
}

/** The one line under an answer that the reader has to know, or none. `count` is in minutes. */
export function noteOf({
  timeline,
  running,
}: AgentMessage):
  { key: "thinking" | "answerFailed" | "answerStopped" } | { minutes: number } | null {
  if (timeline.pauseExpiredAfter !== undefined)
    return { minutes: Math.max(1, Math.round(timeline.pauseExpiredAfter / 60)) };
  if (running) {
    // Then a card of its own says what it waits for.
    if (pendingTimelineInterrupts(timeline).length > 0) return null;
    return drawnBlocks(timeline, running).length > 0 ? null : { key: "thinking" };
  }
  if (timeline.terminalStatus === "failed") return { key: "answerFailed" };
  return timeline.terminalStatus === "cancelled" ? { key: "answerStopped" } : null;
}

/** Work in steps: the one being done, and how many there are. */
export type RunningJob = { step: string; done: number; total: number };

/** How far the agent has come in the plan it made for this answer. */
export function jobOf({ plan }: RunTimeline): RunningJob | null {
  const now = plan?.items.findIndex(({ status }) => status === "in_progress") ?? -1;
  if (!plan || now < 0) return null;
  return { step: plan.items[now].content, done: now + 1, total: plan.items.length };
}
