/**
 * Work an agent handed to others in the background. It outlives the answer that began it,
 * so it belongs to the conversation: a tree of tasks, each with a story of its own.
 *
 * The conversation in front is told live. The others are asked now and then, only to
 * find what waits for the person in them.
 *
 * The line of the conversation in front also tells of the person's list, on whatever device
 * it changes. With none in front the list has a line of its own (`watchList`).
 */
import { create } from "zustand";

import {
  applyTaskActivity,
  applyTaskFrame,
  applyTaskSocketFrame,
  cancelAsyncTask,
  connectConversationChannel,
  connectSidebarChannel,
  connectTaskStream,
  createTaskTree,
  failTaskStop,
  hydrateTaskTree,
  isTaskSettled,
  listConversationTasks,
  listTaskBusyConversations,
  requestTaskStop,
  resumeAsyncTask,
  STOP_GRACE_MS,
  type AsyncTaskTreeState,
  type ConversationSummary,
  type InferenceRun,
  type ResumeInferenceRunBody,
  type SidebarFrame,
} from "@/core";
import { ApiError, useSession } from "@/shared/session";

import { hearQueue, leaveQueue } from "./queue";

/** After a new connection the tree is asked again, but not more often than this. */
const AGAIN_MS = 2000;
/** Other conversations looked into at a time. */
const OTHERS = 4;

/** Tasks listened to at a time: a phone holds few connections to one place. The one looked at goes first. */
const LINES = 1;

type Tasks = { trees: Record<string, AsyncTaskTreeState> };

export const useTasks = create<Tasks>()(() => ({ trees: {} }));

/** Whoever keeps the rest of the person's work. */
type Told = {
  /** Something in this conversation's tasks is not as it was. */
  changed: (conversationId: string) => void;
  /** An answer began: somebody asked here or elsewhere, a task came back, or what waited was sent. */
  began: (run: InferenceRun) => void;
  /** An agent began a conversation (`run`: its first answer), or renamed, pinned or archived some. */
  moved: (changed: ConversationSummary[], run: InferenceRun | null) => void;
  /** A conversation is not as it was, whoever changed it: this is its row in the list now. */
  listed: (summary: ConversationSummary) => void;
  /** Somebody deleted it, with those under it. */
  gone: (conversationId: string) => void;
  /** A line that tells of the list is open: from now on nothing is missed. */
  heard: () => void;
  /** Nobody listened to this conversation for a while. */
  missed: (conversationId: string) => void;
};
const nobody = () => undefined;
let told: Told = {
  ...{ changed: nobody, began: nobody, moved: nobody, listed: nobody, gone: nobody },
  ...{ heard: nobody, missed: nobody },
};
export const tellAboutTasks = (next: Told): void => {
  told = next;
};

/** The tasks listened to: the ones that wait for the person, and the one being looked at. */
const lines = new Map<string, AbortController>();
/** Goes up when the person changes: what was asked for before is nobody's. */
let person = 0;

const userId = () => {
  const { user } = useSession.getState();
  if (!user) throw new ApiError(401);
  return user.id;
};
const treeOf = (id: string) => useTasks.getState().trees[id] ?? createTaskTree(id);

function change(id: string, fold: (tree: AsyncTaskTreeState) => AsyncTaskTreeState): void {
  const before = treeOf(id);
  const next = fold(before);
  if (next === before) return;
  useTasks.setState(({ trees }) => ({ trees: { ...trees, [id]: next } }));
  hear(id);
  told.changed(id);
}

/** What a task waits for is told only in its own story: it is listened to for as long as it waits. */
function hear(conversationId: string): void {
  for (const { taskId, status } of Object.values(treeOf(conversationId).tasks)) {
    const key = `waits ${taskId}`;
    if (status !== "waiting") lines.get(key)?.abort();
    else if (!lines.has(key) && lines.size < LINES) listenTo(conversationId, taskId, key);
  }
}

function listenTo(conversationId: string, taskId: string, key: string): () => void {
  lines.get(key)?.abort();
  const end = new AbortController();
  lines.set(key, end);
  end.signal.addEventListener("abort", () => {
    if (lines.get(key) === end) lines.delete(key);
  });
  void connectTaskStream(
    userId(),
    taskId,
    (frame) => {
      if (!end.signal.aborted)
        change(conversationId, (tree) => applyTaskSocketFrame(tree, taskId, frame, Date.now()));
    },
    // It goes on from what the tree already has of it.
    { signal: end.signal, since: () => treeOf(conversationId).nodes[taskId]?.lastSeq ?? null },
  )
    // Refused for good: what the tree says of it stays.
    .catch(() => undefined)
    .then(() => end.abort());
  return () => end.abort();
}

async function bring(conversationId: string): Promise<void> {
  const mine = person;
  const { clock } = treeOf(conversationId);
  const tasks = await listConversationTasks(userId(), conversationId);
  if (mine === person)
    change(conversationId, (tree) => hydrateTaskTree(tree, tasks, clock, Date.now()));
}

/** The conversations in front with a line of their own. While there is one, the list needs none. */
let watched = 0;
/** Somebody is signed in, whose list is to be told. */
let wanted = false;
let listLine: AbortController | undefined;

const hearList = (frame: SidebarFrame) =>
  frame.type === "conversation" ? told.listed(frame.conversation) : told.gone(frame.conversationId);

/** One line tells of the list, never two and never none. */
function settleList(): void {
  const { user } = useSession.getState();
  if (!wanted || !user || watched > 0) {
    listLine?.abort();
    listLine = undefined;
    return;
  }
  if (listLine) return;
  const { signal } = (listLine = new AbortController());
  const onFrame = (frame: SidebarFrame) => {
    if (!signal.aborted) hearList(frame);
  };
  // Refused: the list is still read when the app comes back.
  void connectSidebarChannel(user.id, onFrame, { signal, onOpen: () => told.heard() }).catch(
    () => undefined,
  );
}

/** Hear of every change in the person's list, on whatever device. Ends with what it returns. */
export function watchList(): () => void {
  wanted = true;
  settleList();
  return () => {
    wanted = false;
    settleList();
  };
}

/** Stay in step with the conversation in front. Ends with what it returns. */
export function watchTasks(conversationId: string): () => void {
  const end = new AbortController();
  watched += 1;
  settleList();
  /** The conversation was just read when the line opens for the first time. */
  let first = true;
  let last = 0;
  const opened = () => {
    ask();
    told.heard();
    // The line tells only what happens from now on.
    if (!first) told.missed(conversationId);
    first = false;
  };
  const ask = () => {
    if (Date.now() - last < AGAIN_MS) return;
    last = Date.now();
    // The next connection asks again.
    void bring(conversationId).catch(() => undefined);
  };
  ask();
  void connectConversationChannel(
    userId(),
    conversationId,
    (frame) => {
      if (end.signal.aborted) return;
      if (frame.type === "task")
        change(conversationId, (tree) => applyTaskFrame(tree, frame.task, frame.event, Date.now()));
      // Never kept by the platform: known only from what is heard.
      if (frame.type === "task_activity")
        change(conversationId, (tree) => applyTaskActivity(tree, frame.taskId, frame.activity));
      if (frame.type === "queue") hearQueue(conversationId, frame.queuedMessages);
      if (frame.type === "run_started") told.began(frame.run);
      if (frame.type === "conversations") told.moved(frame.conversations, frame.run);
      if (frame.type === "conversation" || frame.type === "conversation_removed") hearList(frame);
    },
    { signal: end.signal, onOpen: opened },
  ).catch(() => undefined);
  return () => {
    end.abort();
    leaveQueue(conversationId);
    watched -= 1;
    // Not between one conversation and the next.
    setTimeout(settleList, 0);
  };
}

/** Hear a task's whole story while it is looked at. Ends with what it returns. */
export function viewTask(conversationId: string, taskId: string): () => void {
  for (const end of [...lines.values()]) end.abort();
  const stop = listenTo(conversationId, taskId, `seen ${taskId}`);
  return () => {
    stop();
    for (const id of Object.keys(useTasks.getState().trees)) hear(id);
  };
}

/** Find what waits in the tasks of the other conversations. */
export async function lookAtTasks(): Promise<void> {
  const mine = person;
  const busy = await listTaskBusyConversations(userId());
  if (mine !== person) return;
  const { trees } = useTasks.getState();
  // Also the ones that waited before: somebody may have answered elsewhere.
  const waited = Object.keys(trees).filter((id) =>
    Object.values(trees[id].tasks).some(({ status }) => status === "waiting"),
  );
  const ids = [...new Set([...waited, ...busy])].slice(0, OTHERS);
  await Promise.all(ids.map((id) => bring(id).catch(() => undefined)));
}

/** Tell a waiting task what the person said. */
export async function resumeTask(
  conversationId: string,
  taskId: string,
  body: ResumeInferenceRunBody,
): Promise<void> {
  const mine = person;
  const task = await resumeAsyncTask(userId(), taskId, body);
  if (mine === person)
    change(conversationId, (tree) => applyTaskFrame(tree, task, "TASK_STATUS", Date.now()));
}

/** Stop a task, and everything it handed on. False when it could not be. */
export async function stopTask(conversationId: string, taskId: string): Promise<boolean> {
  const mine = person;
  const task = treeOf(conversationId).tasks[taskId];
  if (!task || isTaskSettled(task.status)) return true;
  change(conversationId, (tree) => requestTaskStop(tree, taskId, Date.now()));
  try {
    const now = await cancelAsyncTask(userId(), taskId);
    if (mine !== person) return true;
    change(conversationId, (tree) => applyTaskFrame(tree, now, "TASK_STATUS", Date.now()));
    // Until then a word of it still working is taken for an old one.
    setTimeout(() => {
      if (mine === person) void bring(conversationId).catch(() => undefined);
    }, STOP_GRACE_MS + 500);
    return true;
  } catch {
    if (mine === person) change(conversationId, (tree) => failTaskStop(tree, taskId));
    return false;
  }
}

/** Whether anything of it still goes on, or waits for the person. */
export const hasTasks = (conversationId: string): boolean =>
  Object.values(treeOf(conversationId).tasks).some(({ status }) => !isTaskSettled(status));

/** Let go of what is known about these conversations. It is asked again when one is opened. */
export const leaveTasks = (conversationIds: string[]): void =>
  useTasks.setState(({ trees }) => ({
    trees: Object.fromEntries(
      Object.entries(trees).filter(([id]) => !conversationIds.includes(id)),
    ),
  }));

export function forgetTasks(): void {
  person += 1;
  for (const end of lines.values()) end.abort();
  lines.clear();
  useTasks.setState({ trees: {} });
}
