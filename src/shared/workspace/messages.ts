/** From the platform's messages to the ones the screens draw. */
import {
  createTimeline,
  isActiveRun,
  settledTimeline,
  type InferenceRun,
  type MessageOut,
} from "@/core";

import type { ChatMessage, Conversation, SentFile, Versions } from "./types";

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

/** They are on the platform: whoever shows them asks for as much of them as it needs. */
const sentFiles = ({ attachments }: MessageOut): SentFile[] =>
  (attachments ?? []).map(({ id, name, mime, size, blobId }) => ({
    ...{ id, name, mime, size, blobId, uri: "" },
    image: mime.startsWith("image/") && Boolean(blobId),
  }));

/** The files of a message that has just left, with the pictures the phone already has. */
export const withOwnPictures = (sent: SentFile[] | undefined, own: SentFile[] = []) =>
  sent?.map((file) => {
    const alike = own.filter(({ name }) => name === file.name);
    return alike.length === 1 ? { ...file, uri: alike[0].uri } : file;
  });

/** Without the pictures themselves, which come inside every message and are many times its size. */
export const withoutPictures = (message: MessageOut): MessageOut =>
  message.attachments?.some(({ data }) => data)
    ? {
        ...message,
        attachments: message.attachments.map((file) => ({ ...file, data: undefined })),
      }
    : message;

/**
 * Whether the platform says the same of it as before. Its time moves with every change of the
 * message itself, but not when a picture joins it or the message it answers is deleted.
 */
const isAsBefore = (before: MessageOut, now: MessageOut): boolean =>
  before.updated_at.getTime() === now.updated_at.getTime() &&
  before.streamingStatus === now.streamingStatus &&
  before.content === now.content &&
  before.liked === now.liked &&
  Boolean(before.compaction?.undoneAt) === Boolean(now.compaction?.undoneAt) &&
  Boolean(before.compaction) === Boolean(now.compaction) &&
  before.agentId === now.agentId &&
  before.parentMessageId === now.parentMessageId &&
  before.rawEvents?.length === now.rawEvents?.length &&
  before.attachments?.map(({ id }) => id).join() === now.attachments?.map(({ id }) => id).join();

/** The platform's messages, with the ones that did not change since `before` as they were: they are not read again. */
export function treeFrom(messages: MessageOut[], before: MessageOut[] = []): MessageOut[] {
  const known = new Map(before.map((message) => [message.id, message]));
  return messages.map((message) => {
    const old = known.get(message.id);
    return old && isAsBefore(old, message) ? old : withoutPictures(message);
  });
}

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
    compacted: Boolean(message.compaction && !message.compaction.undoneAt) || undefined,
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

/**
 * The same, with the messages that are already on the screen and did not change as they are:
 * only the others are drawn again.
 */
export function lineFrom(
  before: Pick<Conversation, "messages" | "tree">,
  tree: MessageOut[],
  leafId?: string | null,
): ChatMessage[] {
  const known = new Set(before.tree);
  const same = new Set(tree.filter((message) => known.has(message)).map(({ id }) => id));
  const shown = new Map(before.messages.map((message) => [message.id, message]));
  return toChatMessages(tree, leafId).map((message) => {
    const old = same.has(message.id) ? shown.get(message.id) : undefined;
    // An answer being written has its words from its live events.
    if (!old || (old.role === "assistant" && old.running)) return message;
    const { versions: was } = old;
    const { versions: is } = message;
    return was?.at === is?.at && was?.ids.join() === is?.ids.join() ? old : message;
  });
}
