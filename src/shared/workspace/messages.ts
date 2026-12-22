/** From the platform's messages to the ones the screens draw. */
import {
  createTimeline,
  isActiveRun,
  settledTimeline,
  type InferenceRun,
  type MessageOut,
} from "@/core";
import type { PickedFile } from "@/shared/attachments";

import type { ChatMessage } from "./types";

/**
 * One line through the conversation. Editing and retrying on the web leave several
 * branches: this is the one that ends in `leafId`, or else in the newest message.
 */
export function pathTo(messages: MessageOut[], leafId?: string | null): MessageOut[] {
  const byId = new Map(messages.map((message) => [message.id, message]));
  const newest = messages.reduce<MessageOut | undefined>(
    (last, message) => (last && last.created_at > message.created_at ? last : message),
    undefined,
  );
  const path: MessageOut[] = [];
  let step = (leafId ? byId.get(leafId) : undefined) ?? newest;
  while (step) {
    path.unshift(step);
    // Taken out as it is used, so a damaged chain cannot go round for ever.
    byId.delete(step.id);
    step = step.parentMessageId ? byId.get(step.parentMessageId) : undefined;
  }
  return path;
}

const sentFiles = ({ attachments }: MessageOut): PickedFile[] =>
  (attachments ?? []).map(({ id, name, mime, size, data }) => ({
    ...{ id, name, mime, size },
    image: mime.startsWith("image/") && Boolean(data),
    uri: data ? `data:${mime};base64,${data}` : "",
  }));

const running = (message: MessageOut) =>
  isActiveRun({ status: message.streamingStatus } as InferenceRun);

export function toChatMessage(message: MessageOut): ChatMessage {
  const { id, sender, content } = message;
  if (sender === "user") {
    const files = sentFiles(message);
    return { id, role: "user", text: content ?? "", files: files.length > 0 ? files : undefined };
  }
  const works = running(message);
  return {
    id,
    role: "assistant",
    // The words of an answer still being written come from its live events.
    timeline: works ? createTimeline() : settledTimeline(message),
    running: works,
  };
}

/** The conversation as it is read. The platform's own notes to an agent are not something the person said. */
export const toChatMessages = (messages: MessageOut[], leafId?: string | null): ChatMessage[] =>
  pathTo(messages, leafId)
    .filter(({ kind }) => kind !== "task_notification")
    .map(toChatMessage);
