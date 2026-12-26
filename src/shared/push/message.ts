/** What a notification carries besides its words. It comes from outside the app: read, never trusted. */
import { z } from "zod";

const Id = z.string().regex(/^[\w-]{1,64}$/);
/** About a conversation. */
const ConversationSchema = z.object({
  conversationId: Id,
  /** `answer`, `needs_you`, or one this version does not know: that one opens its conversation. */
  kind: z.string().catch(""),
  /** The answer or the background task it is about. */
  targetId: Id.optional().catch(undefined),
  /** The schedule that wrote there by itself, if one did. */
  scheduleId: Id.optional().catch(undefined),
});
/** About a run of a workflow. Workflows live on the platform, so there is no conversation to open. */
const WorkflowSchema = z.object({
  targetKind: z.literal("workflow"),
  workflowId: Id,
  /** The run. */
  targetId: Id,
});
const MessageSchema = z.union([WorkflowSchema, ConversationSchema]);
export type ConversationMessage = z.infer<typeof ConversationSchema>;
export type Message = z.infer<typeof MessageSchema>;

export const readMessage = (data: unknown): Message | undefined =>
  MessageSchema.safeParse(data).data;
