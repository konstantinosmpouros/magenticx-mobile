/**
 * How full an agent's context window is: all it is given to read before it answers. When it
 * fills up, the older messages are put into a summary. The person can have that done sooner.
 */
import { create } from "zustand";

import {
  compactConversation,
  MANUAL_COMPACTION_MIN_PERCENT,
  selectConversationContext,
  undoCompaction,
  type InferenceRun,
  type MessageOut,
  type RunContextUsage,
} from "@/core";

import { attempt, type Outcome } from "./manage";
import { toChatMessage, withoutPictures } from "./messages";
import type { Conversation } from "./types";
import { useWorkspace } from "./useWorkspace";

/** The conversation whose older messages are being summarized right now. */
export const useCompacting = create<{ id: string | null }>()(() => ({ id: null }));

/** The end of the line on the screen, as the platform has it. */
const endOf = (conversation: Conversation | undefined): MessageOut | undefined => {
  const last = conversation?.messages.at(-1)?.id;
  return conversation?.tree.find(({ id }) => id === last);
};

/** Nothing before the first answer, or from an agent that does not say. */
export function contextOf(conversation: Conversation | undefined): RunContextUsage | null {
  if (!conversation) return null;
  const { messages, tree } = conversation;
  const last = messages.at(-1);
  // It is asked with every word of an answer, so it looks no further than it has to.
  if (last?.role === "assistant" && last.running && last.timeline.context)
    return selectConversationContext([], { timeline: last.timeline } as InferenceRun);
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    if (messages[at].role !== "assistant") continue;
    const message = tree.findLast(({ id }) => id === messages[at].id);
    if (message?.contextTokens !== undefined) return selectConversationContext([message]);
  }
  return null;
}

/** Why the older messages cannot be summarized now, by the name of its words. */
export type NotNow = "answering" | "never" | "after" | "short" | "little";

export function notNow(conversation: Conversation, context: RunContextUsage): NotNow | null {
  const { messages } = conversation;
  const last = messages.at(-1);
  if (last?.role === "user" ? last.sending : last?.running) return "answering";
  if (!context.compactionPercent) return "never";
  const end = endOf(conversation);
  if (end?.sender !== "ai" || end.error || (end.streamingStatus ?? "completed") !== "completed")
    return "after";
  // The last exchange always stays as it is.
  if (messages.length <= 2) return "short";
  return (context.percent ?? 0) <= MANUAL_COMPACTION_MIN_PERCENT ? "little" : null;
}

/** It was just done, and nothing was said since: it can be taken back. */
export const canUndo = (conversation: Conversation): boolean => {
  const { compaction } = endOf(conversation) ?? {};
  return Boolean(compaction && !compaction.undoneAt);
};

/** The platform's last word on one message, in the place of what is here. */
function take(conversationId: string, message: MessageOut): void {
  const now = withoutPictures(message);
  useWorkspace.setState((work) => {
    const before = work.conversations[conversationId];
    if (!before) return work;
    const next: Conversation = {
      ...before,
      tree: before.tree.map((item) => (item.id === now.id ? now : item)),
      messages: before.messages.map((item) =>
        item.id === now.id ? { ...toChatMessage(now), versions: item.versions } : item,
      ),
    };
    return { conversations: { ...work.conversations, [conversationId]: next } };
  });
}

/** `false`: there was nothing to summarize. */
export async function compact(conversationId: string): Promise<Outcome<boolean>> {
  const end = endOf(useWorkspace.getState().conversations[conversationId]);
  if (!end || useCompacting.getState().id) return { problem: "busy" };
  useCompacting.setState({ id: conversationId });
  const { done, problem } = await attempt((userId) =>
    compactConversation(userId, conversationId, end.id),
  );
  useCompacting.setState({ id: null });
  if (!done) return { problem: problem ?? "failed" };
  if (done.status === "nothing_to_compact") return { done: false };
  take(conversationId, done.message);
  return { done: true };
}

export async function undoCompact(conversationId: string): Promise<Outcome<true>> {
  const end = endOf(useWorkspace.getState().conversations[conversationId]);
  if (!end) return { problem: "failed" };
  const { done, problem } = await attempt((userId) =>
    undoCompaction(userId, conversationId, end.id),
  );
  if (!done) return { problem: problem ?? "failed" };
  take(conversationId, done);
  return { done: true };
}
