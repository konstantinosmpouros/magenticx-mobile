/** What woke the agent up to write an answer, if something did: the platform's note that stands before it. */
import type { TaskNotice } from "@/core";
import { useWorkspace } from "@/shared/workspace";

export function useHeard(conversationId: string, messageId: string): TaskNotice | null {
  return useWorkspace(({ conversations }) => {
    const tree = conversations[conversationId]?.tree;
    const above = tree?.find(({ id }) => id === messageId)?.parentMessageId;
    return (above && tree?.find(({ id }) => id === above)?.taskNotice) || null;
  });
}
