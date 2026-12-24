/** What the person does to a conversation itself. Each one says why, when it did not happen. */
import {
  archiveConversation,
  deleteConversation,
  dislikeMessage,
  forkConversation,
  getArchivedConversations,
  likeMessage,
  renameConversation,
  reportConversation,
  saveConversation,
  setConversationPinned,
  unarchiveConversation,
  type ConversationReportPayload,
} from "@/core";
import { ApiError, useSession } from "@/shared/session";

import { problemOf, shareLine, type SharedLink } from "./api";
import type { Conversation, ConversationSummary, SendProblem } from "./types";
import { useWorkspace } from "./useWorkspace";

export type Outcome<T> =
  { done: T; problem?: undefined } | { done?: undefined; problem: SendProblem };

/** Whoever asked may have signed out meanwhile: then the answer is nobody's. */
export async function attempt<T>(work: (userId: string) => Promise<T>): Promise<Outcome<T>> {
  const { user } = useSession.getState();
  try {
    if (!user) throw new ApiError(401);
    const done = await work(user.id);
    if (useSession.getState().user?.id !== user.id) throw new ApiError(401);
    return { done };
  } catch (error) {
    return { problem: problemOf(error) };
  }
}

const changeRow = (id: string, edit: Partial<ConversationSummary>) =>
  useWorkspace.setState(({ recent }) => ({
    recent: recent.map((row) => (row.id === id ? { ...row, ...edit } : row)),
  }));

/** What this phone knows of it, if it was opened here. */
const changeHere = (id: string, edit: Partial<Conversation>) =>
  useWorkspace.setState((work) => {
    const now = work.conversations[id];
    return now ? { conversations: { ...work.conversations, [id]: { ...now, ...edit } } } : work;
  });

/** Shown at once, and taken back if the platform refuses. */
async function changeAtOnce(
  id: string,
  edit: Partial<ConversationSummary>,
  save: (userId: string) => Promise<unknown>,
): Promise<SendProblem | undefined> {
  const before = useWorkspace.getState().recent.find((row) => row.id === id);
  if (!before) return "failed";
  changeRow(id, edit);
  const { problem } = await attempt(save);
  if (problem) changeRow(id, { title: before.title, pinned: before.pinned });
  return problem;
}

export const pin = (id: string, pinned: boolean) =>
  changeAtOnce(id, { pinned }, (userId) => setConversationPinned(userId, id, pinned));

export const rename = (id: string, title: string) =>
  changeAtOnce(id, { title }, (userId) => renameConversation(userId, id, title));

/** It goes from the platform too, and does not come back. */
export async function remove(id: string): Promise<SendProblem | undefined> {
  const { problem } = await attempt((userId) => deleteConversation(userId, id));
  if (problem) return problem;
  useWorkspace.setState(({ recent, conversations, waiting }) => {
    const { [id]: _gone, ...others } = conversations;
    return {
      recent: recent.filter((row) => row.id !== id),
      waiting: waiting.filter((item) => item.conversationId !== id),
      conversations: others,
    };
  });
}

/** Out of the list, but not gone: it waits in the archive. */
export async function archive(id: string): Promise<SendProblem | undefined> {
  const { problem } = await attempt((userId) => archiveConversation(userId, id));
  if (problem) return problem;
  changeHere(id, { archived: true });
  useWorkspace.setState(({ recent }) => ({ recent: recent.filter((row) => row.id !== id) }));
}

/** Back into the list. */
export async function unarchive(id: string): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) => unarchiveConversation(userId, id));
  if (!done) return problem;
  changeHere(id, { archived: false });
  useWorkspace.getState().list(done);
}

export type Archived = { id: string; title: string; at: Date | null };
const ARCHIVE_PAGE = 50;

/**
 * The archive after the `known` ones, the last put away first, and whether there is more.
 * What went back into the list meanwhile moves the rest, so some may come twice.
 */
export async function archivedAfter(
  known: number,
): Promise<Outcome<{ rows: Archived[]; more: boolean }>> {
  const { done, problem } = await attempt((userId) =>
    getArchivedConversations(userId, Math.floor(known / ARCHIVE_PAGE) + 1, ARCHIVE_PAGE),
  );
  if (!done) return { problem: problem ?? "failed" };
  const rows = done.map(({ id, title, archivedAt }) => ({
    ...{ id, title: title ?? "", at: archivedAt ?? null },
  }));
  return { done: { rows, more: rows.length === ARCHIVE_PAGE } };
}

/** A private conversation becomes one like the others. It cannot be made private again. */
export async function keepPrivate(id: string): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) => saveConversation(userId, id));
  if (!done) return problem;
  changeHere(id, { private: false, title: done.title });
  useWorkspace.getState().list(done);
}

/** Tell the people of the platform that something is wrong with a conversation, or with one answer. */
export async function report(
  id: string,
  what: ConversationReportPayload,
): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) => reportConversation(userId, id, what));
  if (!done) return problem;
  changeRow(id, { reported: Boolean(done.isReported) });
}

/** Good or not. The same opinion twice takes it back. */
export async function rate(
  conversationId: string,
  messageId: string,
  good: boolean,
): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) =>
    (good ? likeMessage : dislikeMessage)(userId, conversationId, messageId),
  );
  if (!done) return problem;
  const liked = done.liked ?? undefined;
  useWorkspace.setState((work) => {
    const { conversations } = work;
    const now = conversations[conversationId];
    if (!now) return work;
    const { tree, messages } = now;
    const next = {
      ...now,
      tree: tree.map((item) => (item.id === messageId ? { ...item, liked } : item)),
      messages: messages.map((item) =>
        item.id === messageId && item.role === "assistant" ? { ...item, liked } : item,
      ),
    };
    return { conversations: { ...conversations, [conversationId]: next } };
  });
}

/** A new conversation that goes on from this answer. Its id. */
export async function fork(conversationId: string, messageId: string): Promise<Outcome<string>> {
  const { done, problem } = await attempt((userId) =>
    forkConversation(userId, conversationId, messageId),
  );
  if (!done) return { problem: problem ?? "failed" };
  useWorkspace.getState().list(done);
  return { done: done.id };
}

/** A link to the conversation as it is read here, up to an answer: the last one, or the one given. */
export async function share(
  conversationId: string,
  messageId?: string,
): Promise<Outcome<SharedLink>> {
  const now = () => useWorkspace.getState().conversations[conversationId];
  // Asked from the list, it may not have been opened here yet.
  if (now()?.state !== "ready") await useWorkspace.getState().open(conversationId);
  if (now()?.state !== "ready") return { problem: "offline" };
  const { messages } = now();
  const last = messages.findLast(({ role }) => role === "assistant");
  const until = messageId ?? last?.id;
  if (!until || (last?.id === until && last.role === "assistant" && last.running))
    return { problem: "busy" };
  return attempt((userId) => shareLine(userId, conversationId, until));
}
