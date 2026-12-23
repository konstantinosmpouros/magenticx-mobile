/** The words of what waits: who asks, for what, and why an answer did not arrive. */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { presentInterrupt, toTitleCase, type ApprovalSummary } from "@/core";
import { useWorkspace, type WaitingItem } from "@/shared/workspace";

/** The things an agent asks to do, in the language on the screen. */
export function useRequest(content: unknown): ApprovalSummary[] {
  const { language } = useTranslation().i18n;
  // The core reads the language by itself, so a change of it has to be said here.
  return useMemo(() => (language ? presentInterrupt(content) : []), [content, language]);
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
