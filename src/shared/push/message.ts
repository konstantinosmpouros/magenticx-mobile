/** What a notification carries besides its words. It comes from outside the app: read, never trusted. */
import { z } from "zod";

const Id = z.string().regex(/^[\w-]{1,64}$/);
const MessageSchema = z.object({
  conversationId: Id,
  /** `answer`, `needs_you`, or one this version does not know: that one opens its conversation. */
  kind: z.string().catch(""),
  /** The answer or the background task it is about. */
  targetId: Id.optional().catch(undefined),
});
export type Message = z.infer<typeof MessageSchema>;

export const readMessage = (data: unknown): Message | undefined =>
  MessageSchema.safeParse(data).data;
