/** The words of what waits: who asks, for what, and why an answer did not arrive. */
import type { TFunction } from "i18next";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
  asToolArgs,
  findMcpToolOrigin,
  hitlActionRequests,
  humaniseName,
  isConversationChange,
  LIST_CONVERSATIONS_TOOL,
  looksLikeMarkdown,
  namedConversations,
  presentApprovalActions,
  presentInterrupt,
  START_CONVERSATION_TOOL,
  toTitleCase,
  type ApprovalAction,
  type ApprovalField,
  type ApprovalSummary,
  type McpToolOrigin,
  type McpToolOriginOf,
} from "@/core";
import { useServerList } from "@/shared/servers";
import { useWorkspace, type WaitingItem } from "@/shared/workspace";

/**
 * What a request about the person's own conversations is about, beyond its title. Nothing for any
 * other tool: the core has the words for those.
 */
function aboutConversations(tool: string, args: unknown, t: TFunction): ApprovalField[] | null {
  const said = asToolArgs(args);
  if (tool === LIST_CONVERSATIONS_TOOL) return [];
  if (tool === START_CONVERSATION_TOOL) {
    const label = t("conversationTools.opensUnder", { ns: "chat" });
    return [{ kind: "markdown", label, value: String(said?.message ?? "") }];
  }
  if (!isConversationChange(tool)) return null;
  const named = namedConversations(said);
  if (named.some(({ newTitle }) => newTitle))
    return named.map(({ title, newTitle = "" }) => ({
      ...{ kind: "prose", label: title, value: newTitle },
    }));
  // One is in the title already.
  return named.length > 1
    ? [{ kind: "prose", value: named.map(({ title }) => `• ${title}`).join("\n") }]
    : [];
}

/** Longer than this, or with a line break, a value takes the full width under its name. */
const INLINE_MAX = 60;
const isInline = (value: string): boolean => value.length <= INLINE_MAX && !value.includes("\n");

/**
 * What a tool without words of its own is about to do (an email to Outlook), as one row for each
 * value, never as code. A tool the summary knows (a command, a file) keeps its fields.
 */
function readable(
  { fields }: ApprovalSummary,
  detail: ApprovalAction["detail"],
  t: TFunction,
): ApprovalField[] {
  if (detail?.kind !== "fields")
    return fields.map((field) => {
      const { kind, label, value } = field;
      // A brief is drawn as the Markdown it is, unless it is one short plain line.
      const brief = detail?.kind === "markdown" && value.trim() === detail.text;
      if (kind !== "markdown" && !brief) return field;
      return label && isInline(value) && !looksLikeMarkdown(value)
        ? { kind: "text", label, value }
        : { kind: "markdown", label, value };
    });
  return detail.fields.map(({ label, value, mono }) => {
    if (mono && (value === "true" || value === "false")) {
      const said = t(value === "true" ? "approvalSummary.yes" : "approvalSummary.no", {
        ns: "chat",
      });
      return { kind: "text", label, value: said };
    }
    if (!mono && looksLikeMarkdown(value)) return { kind: "markdown", label, value };
    // A number is a value like the others, not code.
    if (isInline(value))
      return { kind: "text", label, value, mono: mono && !/^-?[\d.]+$/.test(value) };
    return mono
      ? { kind: "code", label, value, language: "text" }
      : { kind: "prose", label, value };
  });
}

/** "Gmail · Trash message". A tool that repeats its connector ("tavily_search") says it once. */
function titleOf({ tool, serverName }: McpToolOrigin): string {
  const name = humaniseName(tool);
  const repeats = name.toLowerCase().startsWith(`${serverName.toLowerCase()} `);
  return `${serverName} · ${repeats ? humaniseName(name.slice(serverName.length)) : name}`;
}

/** The dot between two names stays with the first one, so no line begins with it. */
export const dotted = (text: string): string => text.replaceAll(" · ", "\u00a0· ");

function summariesOf(content: unknown, t: TFunction, originOf: McpToolOriginOf): ApprovalSummary[] {
  const requests = hitlActionRequests(content);
  const actions = presentApprovalActions(content, originOf);
  return presentInterrupt(content).map((summary, index) => {
    const { toolName = "", args } = requests[index] ?? {};
    const action = actions[index];
    // Most connectors' tools come without theirs ("trash_message"), and a yes has to know whose it is.
    const origin = action?.server ? originOf(toolName) : null;
    const title = origin ? titleOf(origin) : summary.title;
    const fields = aboutConversations(toolName, args, t) ?? readable(summary, action?.detail, t);
    return { ...summary, title, fields };
  });
}

/** The things an agent asks to do, in the language on the screen. */
export function useRequest(content: unknown): ApprovalSummary[] {
  const { t, i18n } = useTranslation();
  const { language } = i18n;
  const servers = useServerList();
  return useMemo(
    // The core reads the language by itself, so a change of it has to be said here.
    () => (language ? summariesOf(content, t, (tool) => findMcpToolOrigin(tool, servers)) : []),
    [content, language, servers, t],
  );
}

/** Who waits, and in which conversation. Work in the background waits by its own name. */
export function useWhere(item: WaitingItem | null | undefined): { agent: string; title: string } {
  const conversationId = item?.conversationId;
  const row = useWorkspace((work) => work.recent.find(({ id }) => id === conversationId));
  const open = useWorkspace((work) => work.conversations[conversationId ?? ""]);
  const agent = item?.task
    ? (toTitleCase(item.task) ?? item.task)
    : (open?.agent.name ?? row?.agent ?? "");
  return { agent, title: row?.title ?? "" };
}

/** Why what the person said did not reach the agent, if it did not. */
export function useProblem(item: WaitingItem | null | undefined): string | null {
  const { t } = useTranslation();
  if (!item?.problem) return null;
  if (item.problem === "offline") return t("chat.problem.offline");
  return t(item.problem === "busy" ? "approval.gone" : "approval.problem");
}
