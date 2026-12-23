/** From the platform's messages to the ones the screens draw. */
import {
  createTimeline,
  isActiveRun,
  settledTimeline,
  type InferenceRun,
  type MessageOut,
} from "@/core";
import type { PickedFile } from "@/shared/attachments";

import type { ChatMessage, Versions } from "./types";

/** The platform's own notes to an agent. */
const NOTE = "task_notification";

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

/** The end of the newest line that goes through this message. */
export function newestAfter(messages: MessageOut[], id: string): string {
  const next = messages
    .filter(({ parentMessageId }) => parentMessageId === id)
    .reduce<MessageOut | undefined>(
      (last, message) => (last && last.created_at > message.created_at ? last : message),
      undefined,
    );
  return next ? newestAfter(messages, next.id) : id;
}

/** The other versions of a message: they answer, or follow, the same one. */
function versionsOf(message: MessageOut, all: MessageOut[]): Versions | undefined {
  const parent = message.parentMessageId ?? null;
  const ids = all
    .filter(
      (other) =>
        (other.parentMessageId ?? null) === parent &&
        other.sender === message.sender &&
        other.kind !== NOTE,
    )
    .sort((a, b) => a.created_at.getTime() - b.created_at.getTime())
    .map(({ id }) => id);
  return ids.length > 1 ? { ids, at: ids.indexOf(message.id) } : undefined;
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
  const { id, sender, content, command } = message;
  if (sender === "user") {
    const files = sentFiles(message);
    return {
      ...{ id, role: "user", text: content ?? "", command: command?.name },
      files: files.length > 0 ? files : undefined,
    };
  }
  const works = running(message);
  return {
    id,
    role: "assistant",
    // The words of an answer still being written come from its live events.
    timeline: works ? createTimeline() : settledTimeline(message),
    running: works,
    made: message.attachments?.filter(({ origin }) => origin === "generated"),
    liked: message.liked ?? undefined,
  };
}

/** The conversation as it is read. The platform's own notes to an agent are not something the person said. */
export const toChatMessages = (messages: MessageOut[], leafId?: string | null): ChatMessage[] =>
  pathTo(messages, leafId)
    .filter(({ kind }) => kind !== NOTE)
    .map((message) => {
      const versions = versionsOf(message, messages);
      return versions ? { ...toChatMessage(message), versions } : toChatMessage(message);
    });
