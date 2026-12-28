/** What woke the agent up to write an answer, if something did: the platform's note that stands before it. */
import { isMessageNotice, type AgentMessageBlock, type TaskNotice } from "@/core";
import { useWorkspace } from "@/shared/workspace";

function useNotice(conversationId: string, messageId: string): TaskNotice | null | undefined {
  return useWorkspace(({ conversations }) => {
    const tree = conversations[conversationId]?.tree;
    const above = tree?.find(({ id }) => id === messageId)?.parentMessageId;
    return above ? tree?.find(({ id }) => id === above)?.taskNotice : null;
  });
}

/** The message of a sub-agent. It works on: this is not its end. */
export function useHeard(conversationId: string, messageId: string): AgentMessageBlock[] {
  const notice = useNotice(conversationId, messageId);
  if (!notice?.text || !isMessageNotice(notice)) return [];
  const { taskId, name, text } = notice;
  const id = `heard:${messageId}`;
  return [{ kind: "agent_message", id, messageId: id, sender: "subagent", taskId, name, text }];
}

/** The end of a conversation the agent had begun. */
export function useEnded(
  conversationId: string,
  messageId: string,
): { id: string; notice: TaskNotice } | null {
  const notice = useNotice(conversationId, messageId);
  return notice?.conversationId && !isMessageNotice(notice)
    ? { id: notice.conversationId, notice }
    : null;
}
