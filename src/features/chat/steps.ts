/** What an agent did on its way to an answer, step by step, in words a person reads. */
import type { TFunction } from "i18next";

import {
  approvalHeadline,
  asToolArgs,
  executeOutcome,
  executeTitle,
  failureLead,
  failureText,
  formatWorkedDuration,
  humaniseName,
  humanReason,
  isMcpTool,
  isRoutineSuccess,
  ownFailureSentence,
  parseEvictedToolResult,
  parseToolArgs,
  presentInterrupt,
  REVIEW_SUGGESTIONS_TOOL,
  reviewSuggestionsTitle,
  streamingToolTitle,
  thoughtTitle,
  toolIconFor,
  toolMeta,
  toolTitle,
  withoutThoughtTitle,
  type ThinkingBlockItem,
  type TimelineBlock,
  type TimelineHitlApproval,
  type TimelineToolExecution,
} from "@/core";
import { DRAWINGS } from "@/shared/ui/drawings";
import type { IconName } from "@/shared/ui/Icon";

export type Step = {
  id: string;
  /** Nothing: a thought. */
  icon?: IconName;
  title: string;
  /** What came of it, in a few words. */
  note?: string;
  live?: boolean;
  failed?: boolean;
  /** What a tap shows. */
  more?: StepMore;
};
export type StepMore = {
  /** In the agent's own prose. */
  prose?: string;
  command?: string;
  output?: string;
};

export type ThinkingBlock = Extract<TimelineBlock, { kind: "thinking" }>;

/** Longer than this is for the computer. */
const MOST = 1600;
const cut = (text: string): string | undefined => {
  const whole = text.trim();
  return whole.length > MOST ? `${whole.slice(0, MOST).trimEnd()}…` : whole || undefined;
};
const joined = (parts: (string | null | undefined)[]): string | undefined =>
  parts.filter(Boolean).join(", ") || undefined;

const drawn = (name: string | undefined): IconName | null =>
  name !== undefined && name in DRAWINGS ? (name as IconName) : null;

/** What the agents service writes for a call that was cut off before it ended: words for the agent. */
const CUT_OFF = /^Tool call \S+ with id \S+ (?:did not complete|was cancelled)/;

/** A second or more. What takes less is not worth a word. */
function timeOf({ startedAt, endedAt }: TimelineToolExecution): string | null {
  const ms = startedAt === undefined || endedAt === undefined ? 0 : endedAt - startedAt;
  return ms < 1000 ? null : formatWorkedDuration(ms);
}

/** The words of the call: what it wrote or ran, and what came back. */
function moreOf(tool: TimelineToolExecution): StepMore | undefined {
  const args = asToolArgs(parseToolArgs(tool.argsText));
  const text = (key: string) => (typeof args?.[key] === "string" ? (args[key] as string) : "");
  if (tool.name === "execute") {
    const { stdout, stderr, status } = executeOutcome(tool);
    const output = [stdout, stderr].filter((part) => part.trim()).join("\n");
    return { command: cut(text("command")), output: cut(output) ?? status.text };
  }
  const result = tool.result?.trim() ?? "";
  const routine = result === "" || isRoutineSuccess(tool.name, result);
  const output = cut(
    routine
      ? text("content") || text("new_string")
      : (parseEvictedToolResult(result)?.preview ?? result),
  );
  return output ? { output } : undefined;
}

function toolStep(tool: TimelineToolExecution, going: boolean, t: TFunction): Step {
  const parsed = parseToolArgs(tool.argsText);
  const args = asToolArgs(parsed);
  const mcp = isMcpTool(tool.name);
  const named = toolTitle(tool.name, parsed);
  const title =
    (tool.state === "input-streaming" && typeof parsed === "string"
      ? streamingToolTitle(tool.name, tool.argsText)
      : null) ??
    (tool.name === "execute"
      ? executeTitle(args)
      : tool.name === REVIEW_SUGGESTIONS_TOOL
        ? reviewSuggestionsTitle(parsed, tool)
        : named === tool.name
          ? humaniseName(tool.name)
          : named);
  const icon = drawn(toolIconFor(tool.name, args)) ?? (mcp ? "mcp" : "tool");
  const step = { id: tool.id, icon, title };

  if (tool.approval?.status === "rejected")
    return { ...step, icon: "refused", note: joined([t("steps.declined"), tool.approval.reason]) };
  if (CUT_OFF.test(tool.result?.trim() ?? ""))
    return { ...step, icon: "refused", note: t("steps.cut") };
  const went = failureText(tool);
  if (went !== null) {
    const own = ownFailureSentence(went);
    return {
      ...step,
      ...{ icon: "failed", failed: true, more: moreOf(tool) },
      title: own?.lead ?? failureLead(tool, args, title),
      note: joined([own ? own.reason : humanReason(went)]),
    };
  }
  if (tool.state === "input-streaming" || tool.state === "input-available")
    return {
      ...step,
      live: going,
      note: tool.approval?.status === "pending" && going ? t("steps.asks") : undefined,
    };
  return {
    ...step,
    note: joined([toolMeta(tool.name, parsed, tool.result), timeOf(tool)]),
    more: moreOf(tool),
  };
}

/** What the person was asked on the way, and said. Still waiting, it has a card of its own. */
function askedStep(asked: TimelineHitlApproval, t: TFunction): Step | null {
  if (asked.status === "pending") return null;
  const yes = asked.status === "approved";
  const { id, questions, answers } = asked;
  if (!questions)
    return {
      id,
      icon: yes ? "shield" : "refused",
      title: approvalHeadline(presentInterrupt(asked.content)),
      note: joined([t(yes ? "steps.approved" : "steps.declined"), asked.reason]),
    };
  const said = questions.map((question) => {
    const answer = answers?.find((one) => one.id === question.id);
    const words = [...(answer?.selected ?? []), answer?.text].filter(Boolean).join(", ");
    return `**${question.question}**\n\n${words || t("steps.noAnswer")}`;
  });
  return {
    id,
    icon: "question",
    title: questions.length === 1 ? questions[0].question : t("steps.asked"),
    note: t(yes ? "steps.answered" : "steps.skipped"),
    more: yes ? { prose: said.join("\n\n") } : undefined,
  };
}

function stepOf(item: ThinkingBlockItem, going: boolean, t: TFunction): Step | null {
  switch (item.kind) {
    case "thought": {
      const title = thoughtTitle(item.text);
      const prose = withoutThoughtTitle(item.text).trim();
      return title
        ? { id: item.id, title, more: prose && prose !== title ? { prose } : undefined }
        : null;
    }
    case "tool":
      return toolStep(item, going, t);
    case "hitl":
      return askedStep(item, t);
    case "delegation":
      // The card of the one it was handed to stands beside the steps.
      return null;
  }
}

/** `going`: the agent is still at it. */
export const stepsOf = (block: ThinkingBlock, going: boolean, t: TFunction): Step[] =>
  block.items.flatMap((item) => stepOf(item, going, t) ?? []);

/** Whether a block of work has anything to show. */
export const hasSteps = ({ items }: ThinkingBlock): boolean =>
  items.some(
    (item) =>
      item.kind === "tool" ||
      (item.kind === "thought" && item.text.trim() !== "") ||
      (item.kind === "hitl" && item.status !== "pending"),
  );
