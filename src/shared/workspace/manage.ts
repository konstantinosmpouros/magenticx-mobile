/** What the person does to a conversation itself. Each one says why, when it did not happen. */
import {
  archiveConversation,
  deleteConversation,
  dislikeMessage,
  forkConversation,
  getArchivedConversations,
  getArchivedMonths,
  likeMessage,
  renameConversation,
  reportConversation,
  saveConversation,
  setConversationPinned,
  setConversationUnread,
  unarchiveConversation,
  type ArchivedMonths,
  type ConversationReportPayload,
  type MonthPage,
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

/** It, and the ones that stand under it: they go where it goes. */
const goesWith =
  (id: string) =>
  (item: { id: string; parentId?: string }): boolean =>
    item.id === id || item.parentId === id;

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
  const { title, pinned, unread } = before;
  if (problem) changeRow(id, { title, pinned, unread });
  return problem;
}

export const pin = (id: string, pinned: boolean) =>
  changeAtOnce(id, { pinned }, (userId) => setConversationPinned(userId, id, pinned));

/** On every device of the person. */
export const markUnread = (id: string, unread: boolean) =>
  changeAtOnce(id, { unread }, (userId) => setConversationUnread(userId, id, unread));

export const rename = (id: string, title: string) =>
  changeAtOnce(id, { title }, (userId) => renameConversation(userId, id, title));

/** It goes from the platform too, and does not come back. */
export async function remove(id: string): Promise<SendProblem | undefined> {
  const { problem } = await attempt((userId) => deleteConversation(userId, id));
  if (problem) return problem;
  const goes = goesWith(id);
  useWorkspace.setState(({ recent, conversations, waiting }) => {
    const gone = new Set([
      id,
      ...[...recent, ...Object.values(conversations)].filter(goes).map((item) => item.id),
    ]);
    return {
      recent: recent.filter((row) => !gone.has(row.id)),
      waiting: waiting.filter((item) => !gone.has(item.conversationId)),
      conversations: Object.fromEntries(
        Object.entries(conversations).filter(([key]) => !gone.has(key)),
      ),
    };
  });
}

/** Out of the list, but not gone: it waits in the archive. */
export async function archive(id: string): Promise<SendProblem | undefined> {
  const { problem } = await attempt((userId) => archiveConversation(userId, id));
  if (problem) return problem;
  changeHere(id, { archived: true });
  const goes = goesWith(id);
  useWorkspace.setState(({ recent }) => ({ recent: recent.filter((row) => !goes(row)) }));
}

/** Back into the list. */
export async function unarchive(id: string): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) => unarchiveConversation(userId, id));
  if (!done) return problem;
  changeHere(id, { archived: false });
  useWorkspace.getState().list(done);
  // What comes back with it: the ones under it, or the one it stands under.
  void useWorkspace.getState().reload();
}

export type Archived = { id: string; title: string; at: Date | null };

/** How many conversations were put away in each month. `query` looks at their titles. */
export const archivedMonths = (query = ""): Promise<Outcome<ArchivedMonths>> =>
  attempt((userId) => getArchivedMonths(userId, query));

/** Some of the ones put away in a month, the last one first. */
export async function archivedIn(page: MonthPage): Promise<Outcome<Archived[]>> {
  const { done, problem } = await attempt((userId) => getArchivedConversations(userId, page));
  if (!done) return { problem: problem ?? "failed" };
  return {
    done: done.map(({ id, title, archivedAt }) => ({
      ...{ id, title: title ?? "", at: archivedAt ?? null },
    })),
  };
}

/** A private conversation becomes one like the others. It cannot be made private again. */
export async function keepPrivate(id: string): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) => saveConversation(userId, id));
  if (!done) return problem;
  changeHere(id, { private: false, title: done.title });
  // The ones under it are kept with it.
  const { conversations, list, reload } = useWorkspace.getState();
  for (const { id: under, parentId } of Object.values(conversations))
    if (parentId === id) changeHere(under, { private: false });
  list(done);
  void reload();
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
