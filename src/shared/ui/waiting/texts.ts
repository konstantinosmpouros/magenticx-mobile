/** The words of what waits: who asks, for what, and why an answer did not arrive. */
import type { TFunction } from "i18next";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
  asToolArgs,
  hitlActionRequests,
  isConversationChange,
  LIST_CONVERSATIONS_TOOL,
  namedConversations,
  presentInterrupt,
  START_CONVERSATION_TOOL,
  toTitleCase,
  type ApprovalField,
  type ApprovalSummary,
} from "@/core";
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

function summariesOf(content: unknown, t: TFunction): ApprovalSummary[] {
  const requests = hitlActionRequests(content);
  return presentInterrupt(content).map((summary, index) => {
    const { toolName, args } = requests[index] ?? {};
    const fields = aboutConversations(toolName ?? "", args, t);
    return fields ? { ...summary, fields } : summary;
  });
}

/** The things an agent asks to do, in the language on the screen. */
export function useRequest(content: unknown): ApprovalSummary[] {
  const { t, i18n } = useTranslation();
  const { language } = i18n;
  // The core reads the language by itself, so a change of it has to be said here.
  return useMemo(() => (language ? summariesOf(content, t) : []), [content, language, t]);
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
