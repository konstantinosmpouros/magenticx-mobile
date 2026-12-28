/** The message of a sub-agent that woke the agent up to write this answer, if one did. It works on: this is not its end. */
import { isMessageNotice, type AgentMessageBlock } from "@/core";
import { useWorkspace } from "@/shared/workspace";

export function useHeard(conversationId: string, messageId: string): AgentMessageBlock[] {
  const notice = useWorkspace(({ conversations }) => {
    const tree = conversations[conversationId]?.tree;
    const above = tree?.find(({ id }) => id === messageId)?.parentMessageId;
    return above ? tree?.find(({ id }) => id === above)?.taskNotice : null;
  });
  if (!notice?.text || !isMessageNotice(notice)) return [];
  const { taskId, name, text } = notice;
  const id = `heard:${messageId}`;
  return [{ kind: "agent_message", id, messageId: id, sender: "subagent", taskId, name, text }];
}
