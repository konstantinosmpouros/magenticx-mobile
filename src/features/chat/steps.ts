/** What an agent did on its way to an answer, step by step, in words a person reads. */
import type { TFunction } from "i18next";

import {
  actionsToTell,
  approvalHeadline,
  asToolArgs,
  DISCOVER_TOOLS,
  executeOutcome,
  executeTitle,
  failureLead,
  failureText,
  finalCoTTitle,
  formatWorkedDuration,
  foundSources,
  humaniseName,
  humanReason,
  isMcpTool,
  isPartialSuccess,
  isToldByAgentCards,
  knownToolTitle,
  LIST_CONVERSATIONS_TOOL,
  liveStepTitle,
  LOAD_TOOLS,
  loadedTools,
  lookTitle,
  mcpFailure,
  mcpToolTitle,
  ownFailureSentence,
  parseCommentListing,
  parseCommentToolResult,
  parseConversationList,
  parseEvictedToolResult,
  parseTaskCheck,
  parseTaskList,
  parseToolArgs,
  presentInterrupt,
  REVIEW_SUGGESTIONS_TOOL,
  reviewSuggestionsTitle,
  streamingToolTitle,
  subjectOrigin,
  taskErrorWords,
  thoughtTitle,
  toolIconFor,
  toolMeta,
  toolTitle,
  withoutThoughtTitle,
  type McpToolOriginOf,
  type ThinkingBlockItem,
  type TimelineBlock,
  type TimelineHitlApproval,
  type TimelineToolExecution,
} from "@/core";
import { DRAWINGS } from "@/shared/ui/drawings";
import type { IconName } from "@/shared/ui/Icon";

import { sentenceOf, shapeOf, type Read } from "./shape";

/** One of several things a step is about: a tool with the logo of its server, or an icon. */
export type Mark = { id: string; name: string; icon: IconName; site?: string };

export type Step = {
  id: string;
  /** Nothing: a thought. */
  icon?: IconName;
  title: string;
  /** What came of it, in a few words. */
  note?: string;
  live?: boolean;
  failed?: boolean;
  /** The server whose tool it is. */
  server?: string;
  /** The host whose picture stands for that server. */
  site?: string;
  /** The tools it got ready, by name. */
  about?: Mark[];
  /** A thought in full, in the agent's own prose. */
  prose?: string;
  /** The call itself, once it is past: what it brought may have a page (`toolPage`). */
  tool?: TimelineToolExecution;
};

/** The server a tool is from, when the person has it. */
export type ServerOf = McpToolOriginOf;

type Around = { going: boolean; t: TFunction; serverOf: ServerOf };

export type ThinkingBlock = Extract<TimelineBlock, { kind: "thinking" }>;

const joined = (parts: (string | null | undefined)[]): string | undefined =>
  parts.filter(Boolean).join(", ") || undefined;

export const drawn = (name: string | undefined): IconName | null =>
  name !== undefined && name in DRAWINGS ? (name as IconName) : null;

/** What the agents service writes for a call that was cut off before it ended: words for the agent. */
const CUT_OFF = /^Tool call \S+ with id \S+ (?:did not complete|was cancelled)/;

/** What a call says that the person turned down, for the agent to read. */
const TURNED_DOWN = /^user rejected the tool call/i;
const turnedDown = ({ result }: TimelineToolExecution) => TURNED_DOWN.test(result?.trim() ?? "");

/** A second or more. What takes less is not worth a word. */
function timeOf({ startedAt, endedAt }: TimelineToolExecution): string | null {
  const ms = startedAt === undefined || endedAt === undefined ? 0 : endedAt - startedAt;
  return ms < 1000 ? null : formatWorkedDuration(ms);
}

/** Our own tools, whose answers have a form we know. */
const OWN =
  /^(ls|glob|grep|read_file|write_file|edit_file|execute|remember|forget|search_past_conversations|view_image|create_skill|(start|check|list|update|cancel)_async_tasks?|(add|list|reply_to)_comments?|user_guide|user_setup|discover_tools|load_tools|resolve_comment|review_suggestions|message_agent|check_(subagent|session)|(start|list|rename|pin|archive)_conversations?)$/;
export const isOwnTool = (name: string): boolean => !isMcpTool(name) && OWN.test(name);

export type ToolArgs = Record<string, unknown>;
export const argsOf = (tool: TimelineToolExecution): ToolArgs =>
  asToolArgs(parseToolArgs(tool.argsText)) ?? {};

/** An answer is read once: the steps are drawn again with every word that comes. */
const reads = new WeakMap<TimelineToolExecution, Read>();
export function readOf(tool: TimelineToolExecution): Read {
  const known = reads.get(tool);
  if (known) return known;
  const evicted = parseEvictedToolResult(tool.result ?? "");
  const read = shapeOf(
    evicted?.preview ?? tool.result ?? "",
    Boolean(evicted) || Boolean(tool.resultTruncated),
  );
  reads.set(tool, read);
  return read;
}

/** Whose tool it is, and what it is called there. */
function serverTool(name: string, serverOf: ServerOf): Pick<Step, "server" | "site" | "title"> {
  const known = serverOf(name);
  const site = known?.site ?? undefined;
  const named = known ? mcpToolTitle(known.tool, known.serverName) : toolTitle(name, null);
  const at = named.indexOf(" · ");
  const server = known?.serverName ?? (at > 0 ? named.slice(0, at) : undefined);
  const title = at > 0 ? named.slice(at + 3) : humaniseName(named);
  // `web_search_exa` of Exa: said once.
  return server && !isMcpTool(name) && title.toLowerCase().endsWith(` ${server.toLowerCase()}`)
    ? { server, site, title: title.slice(0, -server.length - 1) }
    : { server, site, title };
}

/** How a command that did not go well ended. Nothing for one that did. */
export function commandEnd(tool: TimelineToolExecution, t: TFunction): string | null {
  const { status } = executeOutcome(tool);
  if (status.tone !== "fail" && status.tone !== "warn") return null;
  if (/ran past its time limit/.test(tool.result ?? "")) return t("steps.late");
  const code = /exit code (-?\d+)/.exec(tool.result ?? "")?.[1];
  return status.tone === "fail" && code ? t("steps.sandboxFailed", { code }) : status.text;
}

type Said = Pick<Step, "icon" | "failed" | "note">;

/** What came of one of our own tools, where its answer says more than that it is done. */
function saidByOwn({ name, result = "" }: TimelineToolExecution, t: TFunction): Said | null {
  const failed = (note: string): Said => ({ icon: "failed", failed: true, note });
  switch (name) {
    case "grep":
    case "glob":
      return /^No (files|matches) found/.test(result) ? { note: t("steps.nothing") } : null;
    case "search_past_conversations":
      if (/^No relevant/.test(result)) return { note: t("steps.nothing") };
      return /is off for this user/.test(result) ? failed(t("steps.off")) : null;
    case "check_async_task": {
      const check = parseTaskCheck(result);
      if (!check) return null;
      const why = check.error && taskErrorWords(check.error);
      const note = joined([t(`helper.${check.status}`), why]) ?? "";
      return check.status === "failed" ? failed(note) : { note };
    }
    case "list_async_tasks":
      return parseTaskList(result)?.length === 0 ? { note: t("steps.none") } : null;
    case LIST_CONVERSATIONS_TOOL:
      return parseConversationList(result)?.total === 0 ? { note: t("steps.nothing") } : null;
    case "list_comments": {
      const count = parseCommentListing(result)?.threads.length;
      if (count === undefined) return null;
      return { note: count ? t("steps.comments", { count }) : t("steps.noComments") };
    }
    case "add_comment":
    case "reply_to_comment":
      return parseCommentToolResult(result)?.ok === false ? failed(t("steps.notCommented")) : null;
    case DISCOVER_TOOLS: {
      const count = foundSources(result, null).reduce((sum, { tools }) => sum + tools, 0);
      return { note: count ? t("chat:toolMeta.tools", { count }) : t("steps.nothing") };
    }
    default:
      return null;
  }
}

/** What the agent looks up of its own tools is said with their servers' names and logos, never with a list of them. */
function lookedUp(
  { name, result }: TimelineToolExecution,
  args: unknown,
  serverOf: ServerOf,
): Partial<Step> {
  if (name !== DISCOVER_TOOLS && name !== LOAD_TOOLS) return {};
  const origin = subjectOrigin(name, args, result, serverOf);
  const mark: Partial<Step> = origin ? { icon: "mcp", site: origin.site ?? undefined } : {};
  if (name === LOAD_TOOLS)
    return {
      ...mark,
      about: loadedTools(args, serverOf).map(({ id, label, origin: from, icon }) => ({
        ...{ id, name: label, site: from?.site ?? undefined },
        icon: from ? "mcp" : (drawn(icon) ?? "tool"),
      })),
    };
  const title = lookTitle(args, result, serverOf);
  return title ? { ...mark, title } : mark;
}

function toolStep(tool: TimelineToolExecution, around: Around): Step {
  const { going, t, serverOf } = around;
  const parsed = parseToolArgs(tool.argsText);
  const args = asToolArgs(parsed);
  const own = isOwnTool(tool.name);
  const theirs = own ? null : serverTool(tool.name, serverOf);
  const server = theirs?.server;
  const named = own
    ? toolTitle(tool.name, parsed)
    : ((server ? null : knownToolTitle(tool.name, parsed)) ?? theirs?.title ?? tool.name);
  const title =
    (tool.state === "input-streaming" && typeof parsed === "string"
      ? streamingToolTitle(tool.name, tool.argsText)
      : null) ??
    (tool.name === "execute"
      ? executeTitle(args)
      : tool.name === REVIEW_SUGGESTIONS_TOOL
        ? reviewSuggestionsTitle(parsed, tool)
        : named === tool.name
          ? humaniseName(named)
          : named);
  const mark = (server ? "mcp" : drawn(toolIconFor(tool.name, args))) ?? "tool";
  const step: Step = {
    ...{ id: tool.id, icon: mark, title, server, site: theirs?.site },
    ...lookedUp(tool, parsed, serverOf),
  };

  if (tool.approval?.status === "rejected")
    return { ...step, icon: "refused", note: joined([t("steps.declined"), tool.approval.reason]) };
  if (turnedDown(tool)) return { ...step, icon: "refused", note: t("steps.declined") };
  if (CUT_OFF.test(tool.result?.trim() ?? ""))
    return { ...step, icon: "refused", note: joined([server, t("steps.cut")]) };
  if (tool.state === "input-streaming" || tool.state === "input-available")
    return {
      ...step,
      live: going,
      note: tool.approval?.status === "pending" && going ? t("steps.asks") : server,
    };

  const agreed = tool.approval?.status === "approved" ? t("steps.approved") : null;
  /** Past, with what it brought. */
  const past = (more: Partial<Step>): Step => ({
    ...{ ...step, tool, ...more },
    note: joined([agreed, server, more.note]),
  });
  const ended =
    tool.name === "execute" && tool.state === "output-available" ? commandEnd(tool, t) : null;
  if (ended) return past({ icon: "failed", failed: true, note: ended });

  const went = failureText(tool);
  if (went !== null && server) {
    const why = mcpFailure(went);
    const note =
      why.kind === "auth"
        ? t("steps.connect")
        : why.kind === "timeout"
          ? t("steps.silent")
          : why.message;
    return past({ icon: "failed", failed: true, note });
  }
  if (went !== null) {
    const said = ownFailureSentence(went);
    // It was made, only not all of it.
    const partly = tool.name === "create_skill" && isPartialSuccess(tool);
    return past({
      ...(partly ? {} : { icon: "failed", failed: true }),
      title: said?.lead ?? failureLead(tool, args, title),
      note: said ? said.reason : humanReason(went),
    });
  }
  const meta = joined([
    toolMeta(tool.name, parsed, tool.result, server ? serverOf(tool.name)?.serverName : undefined),
    timeOf(tool),
  ]);
  if (own) return past({ note: meta, ...saidByOwn(tool, t) });
  if (tool.sources?.length || tool.resultImages?.length) return past({ note: meta });
  const read = readOf(tool);
  return past({
    note: read.shape.kind === "nothing" ? t("steps.nothing") : (sentenceOf(read) ?? meta),
  });
}

/** What the person was asked on the way, and said. Still waiting, it has a card of its own. */
function askedStep(asked: TimelineHitlApproval, t: TFunction): Step | null {
  if (asked.status === "pending") return null;
  const yes = asked.status === "approved";
  const { id, questions, answers } = asked;
  // "Approved · Start the sub-agent" says nothing its card does not.
  if (isToldByAgentCards(asked)) return null;
  if (!questions) {
    const all = presentInterrupt(asked.content);
    const told = actionsToTell(asked).flatMap((index) => all[index] ?? []);
    return {
      id,
      icon: yes ? "shield" : "refused",
      title: approvalHeadline(told.length ? told : all),
      note: joined([t(yes ? "steps.approved" : "steps.declined"), asked.reason]),
    };
  }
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
    prose: yes ? said.join("\n\n") : undefined,
  };
}

function stepOf(item: ThinkingBlockItem, around: Around): Step | null {
  switch (item.kind) {
    case "thought": {
      const title = thoughtTitle(item.text);
      const prose = withoutThoughtTitle(item.text).trim();
      return title
        ? { id: item.id, title, prose: prose && prose !== title ? prose : undefined }
        : null;
    }
    case "tool":
      return toolStep(item, around);
    case "hitl":
      return askedStep(item, around.t);
    case "delegation":
      // The card of the one it was handed to stands beside the steps.
      return null;
  }
}

/** `going`: the agent is still at it. */
export const stepsOf = (block: ThinkingBlock, around: Around): Step[] =>
  block.items.flatMap((item) => {
    // The refusal is a step of its own: the call it was about would only say it again.
    const told =
      item.kind === "tool" &&
      turnedDown(item) &&
      block.items.some((other) => other.kind === "hitl" && other.status === "rejected");
    return told ? [] : (stepOf(item, around) ?? []);
  });

/** What a stretch of steps came to, counted: "Read 3 files, ran 2 commands". One of nothing but thoughts says how long it thought. */
export function chainTitle(block: ThinkingBlock, { t, serverOf }: Omit<Around, "going">): string {
  const { items, startedAt, endedAt } = block;
  const did = finalCoTTitle(items, serverOf);
  if (did) return did;
  const ms = startedAt !== undefined && endedAt !== undefined ? endedAt - startedAt : 0;
  return ms < 1000 ? t("steps.title") : t("steps.thoughtFor", { time: formatWorkedDuration(ms) });
}

/** What the agent is at, as an action where there are words for it: "Running a command…" */
export function doingNow(block: ThinkingBlock, step: Step): string {
  const tool = step.live ? block.items.find(({ id }) => id === step.id) : undefined;
  return (tool?.kind === "tool" && liveStepTitle(tool.name, tool.argsText)) || step.title;
}

/** Whether a block of work has anything to show. */
export const hasSteps = ({ items }: ThinkingBlock): boolean =>
  items.some(
    (item) =>
      item.kind === "tool" ||
      (item.kind === "thought" && item.text.trim() !== "") ||
      (item.kind === "hitl" && item.status !== "pending" && !isToldByAgentCards(item)),
  );
