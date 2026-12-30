/**
 * The person's work, shared by every screen: their conversations and agents as the
 * platform holds them, and the answers being written right now.
 *
 * Nothing of it is kept on the phone. It is asked for after the sign-in and
 * forgotten with the sign-out.
 */
import { create } from "zustand";

import {
  cancelInferenceRun,
  createTimeline,
  DEFAULT_APPROVAL_MODE,
  getActiveInferenceRuns,
  getConversationDetail,
  getConversations,
  getLastApprovalMode,
  getSidebarConversations,
  isAskUserAnswered,
  isActiveRun,
  isDecisionInFlight,
  markDecisionSent,
  mergeRunEvent,
  nextDecisionDeadline,
  pendingTimelineInterrupts,
  pruneExpiredDecisions,
  resumeInferenceRun,
  setConversationApprovalMode,
  setLastApprovalMode,
  settleDecisionsForRun,
  waitingTasks,
  type ApprovalMode,
  type AskUserAnswer,
  type ConversationSummary as PlatformSummary,
  type DecisionsInFlight,
  type InferenceRun,
  type InferenceRunEvent,
  type InferenceStartResponse,
  type MessageOut,
  type ResumeInferenceRunBody,
} from "@/core";
import type { PickedFile } from "@/shared/attachments";
import { ApiError, OfflineError, useSession } from "@/shared/session";

import { answerAgain, loadAgents, problemOf, sendMessage } from "./api";
import { effortFor } from "./effort";
import { followRun } from "./follow";
import { forgetUsed, markUsed, outOfUse, renameUsed } from "./memory";
import {
  lineFrom,
  newestAfter,
  pathTo,
  toChatMessage,
  treeFrom,
  withoutPictures,
  withOwnPictures,
} from "./messages";
import {
  dropFromQueue,
  forgetQueue,
  hearQueue,
  putInQueue,
  timesHeard,
  waitingWords,
} from "./queue";
import { afterReading, isFull, olderThan, PAGE, sameRow, withoutRow, withRow } from "./rows";
import {
  forgetTasks,
  hasTasks,
  leaveTasks,
  lookAtTasks,
  resumeTask,
  tellAboutTasks,
  useTasks,
  watchTasks,
} from "./tasks";
import type {
  AgentSummary,
  ChatMessage,
  Conversation,
  ConversationSummary,
  Loading,
  Manner,
  SendProblem,
  UserMessage,
  WaitingItem,
} from "./types";
import { waitingIn } from "./waiting";

/** The menu and the app are opened again and again: lists this young are not asked for once more. */
const FRESH_MS = 15_000;
/** Agents, and how freely they work, change now and then. */
const AGENTS_FRESH_MS = 5 * 60_000;
/** An answer whose line was lost is asked for again at once, but not more often than this. */
const LOST_MS = 10_000;
/** How the names given here begin, until the platform gives its own. */
const OURS = "local-";
/** Words arrive faster than a phone needs to draw them. */
const DRAW_MS = 60;
/**
 * How many answers are listened to without being asked for, to know what waits in them.
 * Android holds five connections to one place at a time: the list has one, the rest are for the person.
 */
const LISTEN = 2;
/** The same while a conversation is in front, which needs lines of its own and tells of the list too. */
const LISTEN_BESIDE = 1;

type Work = {
  /** How far the lists of conversations and agents have come. */
  state: Loading;
  waiting: WaitingItem[];
  recent: ConversationSummary[];
  /** Older conversations are still on the platform. */
  more: boolean;
  agents: AgentSummary[];
  /** The id of the agent the next conversation is with, in text and in voice. */
  agent: string;
  conversations: Record<string, Conversation>;
  /** What an agent may do without asking, as it was last chosen: a new conversation begins with it. */
  mode: ApprovalMode;
  /** The next conversation is a private one. */
  hidden: boolean;
  /** The conversation on the screen. */
  front: string | null;
  /** The id the platform gave to a conversation that began here under another. */
  renamed: Record<string, string>;
  /** Where a conversation was left, by its last message, as written or closed on this phone. Empty: closed. */
  recaps: Record<string, string>;
};

type Workspace = Work & {
  /** Ask for the lists, again when they are already here. */
  load: () => Promise<void>;
  /** Ask for them now, however young they are: something changed that only the platform knows whole. */
  reload: () => Promise<void>;
  loadMore: () => Promise<void>;
  /** Forget everything: somebody else may sign in. */
  forget: () => void;
  /**
   * Bring a conversation's messages, and follow its answer if one is being written. False when
   * something happened in it here meanwhile: that is newer, so what came was left aside.
   */
  open: (conversationId: string) => Promise<boolean>;
  /** Read the conversation on the screen again: something may have been said in it with nobody listening here. */
  catchUp: () => Promise<void>;
  /** This conversation is on the screen, until what it returns is called. */
  face: (conversationId: string) => () => void;
  /** What the agent may do without asking: here, or in the next conversation. False when it was not kept. */
  allow: (mode: ApprovalMode, conversationId?: string) => Promise<boolean>;
  /** Find the answers being written that began elsewhere, and listen to them. */
  look: () => Promise<void>;
  /** Yes or no, to each thing the agent asked to do. False when it did not get there. */
  decide: (id: string, decisions: ("approve" | "reject")[]) => Promise<boolean>;
  /** Answer the next of the agent's questions. Nothing chosen or written leaves it to the agent. */
  answer: (id: string, answer: Omit<AskUserAnswer, "id">) => Promise<boolean>;
  choose: (agentId: string) => void;
  /** Have the next conversation be private, or not. */
  hide: (hidden: boolean) => void;
  /** The person has seen what is in it. */
  read: (conversationId: string) => void;
  /** Remember what was written about where a conversation was left. Nothing: the person closed it. */
  keepRecap: (messageId: string, text: string) => void;
  /** Start a conversation with the chosen agent and return its id. */
  begin: (text: string, files?: PickedFile[], manner?: Manner) => string;
  /**
   * Ask something beside a conversation, in a new one that stands under it. Its agent knows the
   * other up to this message, also half written. Nothing changes there. Returns the new id.
   */
  aside: (parentId: string, messageId: string, text: string, files?: PickedFile[]) => string;
  /**
   * Say something in a conversation. While an answer is being written there it waits (queue.ts).
   * False when it cannot be said yet: what was said before is still on its way.
   */
  send: (conversationId: string, text: string, files?: PickedFile[], manner?: Manner) => boolean;
  /** Send a message that did not leave once more, also one that was to wait. */
  resend: (conversationId: string, messageId: string) => void;
  /** Say one of the person's messages differently. What was said before stays as an earlier version. */
  edit: (conversationId: string, messageId: string, text: string) => void;
  /** Have a message answered once more. Says why when it was not. */
  retry: (conversationId: string, messageId: string) => Promise<SendProblem | null>;
  /** Go to another version of a message, and what followed it. */
  turn: (conversationId: string, versionId: string) => void;
  /** Put a conversation in the list, or bring what the list says of it up to date. */
  list: (summary: PlatformSummary) => void;
  /** Stop the answer being written. */
  stop: (conversationId: string) => void;
  /** It is no more, and those under it with it. */
  drop: (conversationId: string) => void;
};

const NOTHING: Work = {
  state: "loading",
  waiting: [],
  recent: [],
  more: false,
  agents: [],
  agent: "",
  conversations: {},
  mode: DEFAULT_APPROVAL_MODE,
  hidden: false,
  front: null,
  renamed: {},
  recaps: {},
};

type Live = {
  conversationId: string;
  run: InferenceRun | null;
  end: AbortController;
  drawing?: ReturnType<typeof setTimeout>;
  /** Not listened to any more, though it is not over. */
  dropped?: boolean;
};

/** The answers this phone listens to, by the id they share with their message. */
const live = new Map<string, Live>();
/** When the line of an answer was last lost before its end. */
const lost = new Map<string, number>();
/**
 * What the person said to a paused answer and the platform took, until the answer goes on.
 * Should it never do, what waited shows again.
 */
let sent: DecisionsInFlight = new Map();
let expiry: ReturnType<typeof setTimeout> | undefined;
/** Goes up when the person changes: what was asked for before is nobody's. */
let person = 0;
let counter = 0;
let page = 1;
/** When the lists last came, and when the agents did. */
let readAt = 0;
let met = 0;
const nextId = () => `${OURS}${(counter += 1)}`;

const userId = () => {
  const { user } = useSession.getState();
  if (!user) throw new ApiError(401);
  return user.id;
};
/** Written here and not on the platform: on its way, or stopped by a problem. */
const unsent = (message: ChatMessage) =>
  message.role === "user" && Boolean(message.sending || message.problem);
/** On its way from here: a message, or the wish for another answer, which has no name on the platform yet. */
const isLeaving = (message: ChatMessage) =>
  message.role === "user" ? message.sending : message.running && message.id.startsWith(OURS);
/** An answer already being drawn keeps its words when the platform's copy, still empty, arrives. */
const withLive = (message: ChatMessage): ChatMessage => {
  const timeline = live.get(message.id)?.run?.timeline;
  return message.role === "assistant" && message.running && timeline
    ? { ...message, timeline }
    : message;
};
/** Private, or put away: it has no place in the list. */
const unlisted = ({ isPrivate, isArchived }: Pick<PlatformSummary, "isPrivate" | "isArchived">) =>
  Boolean(isPrivate || isArchived);
const stateAfter = (error: unknown): Loading =>
  error instanceof OfflineError ? "offline" : "failed";

export const useWorkspace = create<Workspace>()((set, get) => {
  const change = (id: string, edit: (now: Conversation) => Conversation) =>
    set((work) => {
      const now = work.conversations[id];
      // The same work back: nobody is told that something changed.
      return now ? { conversations: { ...work.conversations, [id]: edit(now) } } : work;
    });
  const isDrawn = (id: string, messageId: string) =>
    Boolean(get().conversations[id]?.messages.some((message) => message.id === messageId));
  const changeMessage = (id: string, messageId: string, next: ChatMessage) => {
    // Not a change of the conversation: whoever is bringing the message must not be told it is late.
    if (!isDrawn(id, messageId)) return;
    change(id, (now) => ({
      ...now,
      messages: now.messages.map((message) =>
        message.id === messageId
          ? ({ versions: message.versions, ...next } as ChatMessage)
          : message,
      ),
    }));
  };
  /** The conversation on the screen, by the name the platform knows it by. */
  const faced = () => {
    const { front, renamed } = get();
    return front && (renamed[front] ?? front);
  };
  /** Let go of the conversations nobody used for a while. */
  const tidy = () => {
    const { conversations, waiting, front } = get();
    const listened = new Set([...live.values()].map(({ conversationId }) => conversationId));
    const old = outOfUse(
      conversations,
      ({ id, saved, messages }) =>
        id === front ||
        !saved ||
        listened.has(id) ||
        hasTasks(id) ||
        waitingWords(id).length > 0 ||
        waiting.some(({ conversationId }) => conversationId === id) ||
        messages.some((message) => unsent(message) || ("running" in message && message.running)),
    );
    if (old.length === 0) return;
    const kept = Object.entries(conversations).filter(([id]) => !old.includes(id));
    set({ conversations: Object.fromEntries(kept) });
    leaveTasks(old);
  };
  /** The platform's last word on an answer, for when the person comes back to it from another version. */
  const keep = (id: string, message: MessageOut) =>
    change(id, (now) => ({
      ...now,
      tree: now.tree.map((other) => (other.id === message.id ? message : other)),
    }));

  /** The list's row for what the platform says. */
  const rowOf = (
    summary: Omit<PlatformSummary, "created_at" | "updated_at"> &
      Record<"created_at" | "updated_at", string | Date>,
    unread = Boolean(summary.isUnread),
  ): ConversationSummary => {
    const before = get().recent.find(({ id }) => id === summary.id);
    const row: ConversationSummary = {
      id: summary.id,
      title: summary.title ?? "",
      agent: summary.agent.name,
      at: new Date(summary.updated_at).getTime() || Date.now(),
      pinned: Boolean(summary.isPinned),
      unread,
      running: Boolean(summary.isStreaming) || Boolean(summary.hasActiveTasks),
      reported: Boolean(summary.isReported),
      began: new Date(summary.created_at).getTime() || 0,
      parentId: summary.nestedParentId ?? undefined,
    };
    // A row that says the same is the same one, so it is not drawn again.
    return before && sameRow(before, row) ? before : row;
  };
  /** At the top of the list. What is said under another conversation brings that one up with it. */
  const place = (row: ConversationSummary) => {
    const parent = get().recent.find(({ id }) => id === row.parentId);
    set(({ recent }) => ({
      recent: [
        ...(parent ? [{ ...parent, at: Math.max(parent.at, row.at) }] : []),
        row,
        ...recent.filter(({ id }) => id !== row.id && id !== parent?.id),
      ],
    }));
    // Older than the part of the list that is here, until now.
    if (row.parentId && !parent) void get().reload();
  };

  const changeWaiting = (id: string, edit: Partial<WaitingItem>) =>
    set(({ waiting }) => ({
      waiting: waiting.map((item) =>
        item.id === id ? ({ ...item, ...edit } as WaitingItem) : item,
      ),
    }));

  /** Put what waits in one answer or task in the place of what it waited for before. */
  const replaceWaiting = (runId: string, find: (before: WaitingItem[]) => WaitingItem[]) => {
    const { waiting } = get();
    const before = waiting.filter((item) => item.runId === runId);
    const next = find(before);
    const same =
      next.length === before.length && next.every((item, index) => item === before[index]);
    if (!same) set({ waiting: [...waiting.filter((item) => item.runId !== runId), ...next] });
  };
  const isSent = (runId: string) => (interruptId: string) =>
    isDecisionInFlight(sent, runId, interruptId, Date.now());
  /** Bring the list of what waits in step with one answer. */
  const wait = (runId: string) => {
    const entry = live.get(runId);
    const { conversationId = "", run } = entry ?? {};
    replaceWaiting(runId, (before) =>
      run
        ? waitingIn({ id: runId, timeline: run.timeline, conversationId }, before, isSent(runId))
        : [],
    );
  };
  /** The same with the tasks of a conversation. */
  const waitTasks = (conversationId: string) => {
    const tree = useTasks.getState().trees[conversationId];
    const paused = tree ? waitingTasks(tree) : [];
    const ids = new Set(paused.map(({ taskId }) => taskId));
    for (const item of get().waiting)
      if (item.task && item.conversationId === conversationId && !ids.has(item.runId))
        replaceWaiting(item.runId, () => []);
    for (const { taskId, name } of paused)
      replaceWaiting(taskId, (before) =>
        waitingIn(
          { id: taskId, task: name, timeline: tree.nodes[taskId]?.timeline, conversationId },
          before,
          isSent(taskId),
        ),
      );
  };
  const keepSent = (next: DecisionsInFlight) => {
    if (next === sent) return;
    sent = next;
    clearTimeout(expiry);
    const deadline = nextDecisionDeadline(sent);
    if (deadline === null) return;
    expiry = setTimeout(
      () => {
        keepSent(pruneExpiredDecisions(sent, Date.now()));
        for (const runId of live.keys()) wait(runId);
        for (const id of Object.keys(useTasks.getState().trees)) waitTasks(id);
      },
      Math.max(0, deadline - Date.now()) + 50,
    );
  };

  /** Tell a paused answer what the person said. */
  const resume = async (
    { id, runId, interruptId, threadId, task, conversationId }: WaitingItem,
    said: Pick<ResumeInferenceRunBody, "decision" | "decisions" | "value">,
  ): Promise<boolean> => {
    const mine = person;
    changeWaiting(id, { sending: true, problem: undefined });
    try {
      const body = { interruptId, threadId, ...said };
      if (task) await resumeTask(conversationId, runId, body);
      else await resumeInferenceRun(userId(), runId, body);
      if (mine !== person) return false;
      keepSent(markDecisionSent(sent, runId, interruptId, Date.now()));
      if (task) waitTasks(conversationId);
      else wait(runId);
      return true;
    } catch (error) {
      if (mine === person) changeWaiting(id, { sending: false, problem: problemOf(error) });
      return false;
    }
  };

  /** The answers listened to in other conversations than this one. */
  const beside = (front: string | null) =>
    [...live.values()].filter(({ conversationId }) => conversationId !== front);

  /** Listen to an answer until its end, drawing it as it grows. */
  const follow = (conversationId: string, runId: string) => {
    if (live.has(runId)) return;
    const mine = person;
    const entry: Live = { conversationId, run: null, end: new AbortController() };
    live.set(runId, entry);

    const draw = () => {
      entry.drawing = undefined;
      const timeline = entry.run?.timeline;
      if (!timeline) return;
      changeMessage(conversationId, runId, {
        id: runId,
        role: "assistant",
        timeline,
        running: true,
      });
    };
    const onEvent = (event: InferenceRunEvent) => {
      if (mine !== person) return;
      // The last frame holds the whole answer once more. It is read below, from its message.
      if (event.type !== "terminal") {
        entry.run = mergeRunEvent(entry.run, event);
        const pending = pendingTimelineInterrupts(entry.run?.timeline).map(({ id }) => id);
        const progress = { runId, active: true, pendingInterruptIds: pending };
        const streamed = event.type === "events";
        keepSent(settleDecisionsForRun(sent, { ...progress, streamed }, Date.now()));
        wait(runId);
        entry.drawing ??= setTimeout(draw, DRAW_MS);
        return;
      }
      clearTimeout(entry.drawing);
      // Over: nothing waits in it, even if the line takes a while to close.
      entry.run = null;
      wait(runId);
      if (event.message) {
        const message = withoutPictures(event.message);
        keep(conversationId, message);
        changeMessage(conversationId, runId, toChatMessage(message));
      }
      const { summary } = event;
      if (!summary || unlisted(summary)) return;
      // The platform hears only in a moment that the person has it before them.
      const inFront = conversationId === get().front;
      place(rowOf(summary, Boolean(summary.isUnread) && !inFront));
    };
    const { signal } = entry.end;
    void followRun({ userId: userId(), runId, signal, onEvent })
      .catch(() => undefined)
      .then(() => {
        clearTimeout(entry.drawing);
        live.delete(runId);
        // It gave its line away: what it waits for still stands.
        if (entry.dropped) return;
        if (mine === person) wait(runId);
        // Its end was lost or refused: the platform's own copy has the last word.
        const still = get().conversations[conversationId]?.messages.some(
          (message) => message.id === runId && message.role === "assistant" && message.running,
        );
        if (mine !== person || !still) return;
        // Refused again right away, though it is said to run: `look` asks in a while, not a circle here.
        const before = lost.get(runId) ?? -Infinity;
        lost.set(runId, Date.now());
        if (Date.now() - before > LOST_MS) void get().open(conversationId);
      });
  };

  /** The conversations being read again now, so that all who ask for it wait for the same answer. */
  const catching = new Map<string, Promise<void>>();
  const catchUp = (id: string): Promise<void> => {
    const mine = person;
    const again = async () => {
      // Twice: the answer before may say its last word meanwhile, and then the first reading does not count.
      for (let tries = 0; tries < 2; tries += 1) {
        const now = get().conversations[id];
        // What is on its way from here brings the conversation with it.
        if (mine !== person || !now?.saved || now.messages.some(isLeaving)) return;
        if (await get().open(id)) return;
      }
    };
    const already = catching.get(id);
    if (already) return already;
    const reading = again().finally(() => catching.delete(id));
    catching.set(id, reading);
    return reading;
  };

  /** The platform began an answer: the conversation is what it says now, and the answer is followed. */
  const begun = (
    conversationId: string,
    { detail, summary, run }: InferenceStartResponse,
    message?: UserMessage,
  ) => {
    const { id, agent } = detail;
    renameUsed(conversationId, id);
    set(({ conversations, renamed }) => {
      const { [conversationId]: before, ...others } = conversations;
      const tree = treeFrom(detail.messages ?? [], before.tree);
      const messages = lineFrom(before, tree, run.id).map((item) =>
        // The phone's own pictures are already on the screen; no need to draw their copies.
        message && item.role === "user" && item.id === run.parentMessageId
          ? { ...item, files: withOwnPictures(item.files, message.files) }
          : item,
      );
      const conversation: Conversation = {
        ...{ id, saved: true, state: "ready", tree, mode: detail.approvalMode ?? undefined },
        ...{ title: detail.title, private: detail.isPrivate, archived: detail.isArchived },
        parentId: detail.nestedParentId ?? undefined,
        messages: [
          ...messages,
          ...before.messages.filter((item) => item.id !== message?.id && unsent(item)),
        ],
        agent: { id: agent.id, name: agent.name },
      };
      return {
        conversations: { ...others, [id]: conversation },
        renamed: id === conversationId ? renamed : { ...renamed, [conversationId]: id },
      };
    });
    if (!unlisted(summary)) place(rowOf(summary, false));
    follow(id, run.id);
  };

  /** Bring one of the person's messages to the platform, and listen to the answer. `waits`: it is drawn in the queue. */
  const deliver = async (conversationId: string, message: UserMessage, waits = false) => {
    const mine = person;
    const { id, text, command, to } = message;
    try {
      const before = get().conversations[conversationId];
      // Opened without a network: there was no agent to choose yet.
      if (!before.agent.id && !get().agent) await get().load();
      const agentId = to ?? (before.agent.id || get().agent);
      if (!agentId) throw new OfflineError("No agent yet");
      const last = before.messages.findLast((item) => !unsent(item));
      const effort = message.spoken ? undefined : await effortFor(userId(), agentId);
      const said = timesHeard(conversationId);
      const { parentId, askedAt } = before;
      const outcome = await sendMessage(userId(), {
        ...{ agentId, text, command, effort, hidden: before.private },
        files: message.files ?? [],
        spoken: message.spoken,
        after: before.saved && last ? { conversationId, messageId: last.id } : undefined,
        beside: parentId && askedAt ? { conversationId: parentId, messageId: askedAt } : undefined,
        edits: message.edits ? { conversationId, messageId: message.edits } : undefined,
      });
      if (mine !== person) return;
      if (waits) dropFromQueue(conversationId, id);
      if (!outcome.queued) return begun(conversationId, outcome.response, message);
      // The channel may have told more since, such as that it was read already.
      if (timesHeard(conversationId) === said) hearQueue(conversationId, outcome.queuedMessages);
      if (waits) return;
      // Nobody here knew of the answer it waits for.
      change(conversationId, (now) => ({
        ...now,
        messages: now.messages.filter((item) => item.id !== id),
      }));
      void get().open(conversationId);
    } catch (error) {
      if (mine !== person) return;
      const problem = problemOf(error);
      if (waits) putInQueue(conversationId, { id, text, command, to, problem });
      else changeMessage(conversationId, id, { ...message, sending: false, problem });
    }
  };

  /** An agent put its hand to the person's conversations: the list and the open titles follow at once. */
  const moved = (changed: PlatformSummary[], run: InferenceRun | null) => {
    // The ones under it go where it goes.
    const gone = changed.filter(({ isArchived }) => isArchived).map(({ id }) => id);
    if (gone.length > 0) set(({ recent }) => ({ recent: gone.reduce(withoutRow, recent) }));
    let unknown = false;
    for (const summary of changed) {
      const { id, title, isArchived } = summary;
      change(id, (now) => ({ ...now, title: title ?? now.title, archived: isArchived }));
      if (unlisted(summary)) continue;
      const { recent } = get();
      const before = recent.find((row) => row.id === id);
      // Whether its answer is on its way is known better here.
      const row = {
        ...rowOf(summary),
        running: before?.running ?? (run?.conversationId === id && isActiveRun(run)),
      };
      if (before) set({ recent: recent.map((other) => (other.id === id ? row : other)) });
      else if (recent.some((other) => other.id === row.parentId)) place(row);
      else unknown = true;
    }
    // On a part of the list that is not here, or back from the archive.
    if (unknown) void get().reload();
    if (run && isActiveRun(run) && beside(get().front).length < LISTEN_BESIDE)
      follow(run.conversationId, run.id);
  };

  /** A paused answer says only in its own events what it waits for: it goes before one that is only being written. */
  const hearWaiting = (conversationId: string, runId: string) => {
    const { front, waiting } = get();
    if (live.has(runId)) return;
    const others = beside(front);
    if (others.length >= (front ? LISTEN_BESIDE : LISTEN)) {
      const [, spare] =
        [...live].find(
          ([id, entry]) => others.includes(entry) && !waiting.some((item) => item.runId === id),
        ) ?? [];
      // All of them wait. This one has its turn when one was answered.
      if (!spare) return;
      spare.dropped = true;
      spare.end.abort();
    }
    follow(conversationId, runId);
  };

  /** A conversation is not as it was, on whatever device: its row takes its place at once. */
  const listed = (summary: PlatformSummary) => {
    const { id, title, isArchived, isWaiting, activeRunId } = summary;
    const known = get().conversations[id];
    // Only a true change: whoever is reading it now must not be told that it is late.
    if (
      known &&
      (Boolean(known.archived) !== Boolean(isArchived) || (title ?? known.title) !== known.title)
    )
      change(id, (now) => ({ ...now, title: title ?? now.title, archived: isArchived }));
    if (unlisted(summary)) return set(({ recent }) => ({ recent: withoutRow(recent, id) }));
    const { recent, more, waiting } = get();
    // Whether the one on the screen was seen is known here.
    const seen = id === faced() && !recent.some((row) => row.id === id && row.unread);
    const rows = withRow(recent, rowOf(summary, seen ? false : undefined), more);
    if (rows) set({ recent: rows });
    else void get().reload();
    if (isWaiting && activeRunId) hearWaiting(id, activeRunId);
    // It may have been answered on the other device. A new name or a pin does not say.
    else if (
      isWaiting === false &&
      waiting.some((item) => item.conversationId === id && !item.task && !live.has(item.runId))
    )
      void get().look();
  };

  tellAboutTasks({
    changed: waitTasks,
    moved,
    listed,
    gone: (conversationId) => get().drop(conversationId),
    // The line tells only what happens from now on.
    heard: () => void get().reload(),
    missed: (conversationId) => void catchUp(conversationId),
    // Its message is new too, so the conversation is read. One asked for here brings itself.
    began: ({ id, conversationId }) => {
      if (!isDrawn(conversationId, id)) void catchUp(conversationId);
    },
  });

  return {
    ...NOTHING,
    load: async () => {
      const mine = person;
      const ready = get().state === "ready";
      if (ready && Date.now() - readAt < FRESH_MS) return;
      const knows = ready && Date.now() - met < AGENTS_FRESH_MS;
      if (!ready) set({ state: "loading" });
      const asked = get().recent;
      try {
        const [agents, rows] = await Promise.all([
          knows ? get().agents : loadAgents(),
          getSidebarConversations(userId(), PAGE),
        ]);
        if (mine !== person) return;
        readAt = Date.now();
        set(({ agent, recent, more }) => {
          const first = rows.map((row) => rowOf(row));
          const older = olderThan(first, recent);
          if (older.length === 0) page = 1;
          return {
            state: "ready",
            agents,
            agent: agents.some(({ id }) => id === agent) ? agent : (agents[0]?.id ?? ""),
            recent: afterReading(first, recent, asked),
            more: older.length > 0 ? more : isFull(first),
          };
        });
        void get().look();
        if (knows) return;
        // Until it is here, the careful one.
        const mode = await getLastApprovalMode(userId()).catch(() => null);
        if (!mode || mine !== person) return;
        met = Date.now();
        set({ mode });
      } catch (error) {
        // What is already on the screen stays: old is better than nothing.
        if (mine === person && get().state !== "ready") set({ state: stateAfter(error) });
      }
    },
    reload: () => {
      readAt = 0;
      return get().load();
    },
    look: async () => {
      const mine = person;
      void lookAtTasks().catch(() => undefined);
      try {
        const runs = await getActiveInferenceRuns(userId());
        if (mine !== person) return;
        const { front, waiting } = get();
        const unheard = runs.filter(({ id }) => !live.has(id));
        const free = (front ? LISTEN_BESIDE : LISTEN) - beside(front).length;
        const found = [
          ...unheard.filter((run) => run.conversationId === front),
          ...unheard.filter((run) => run.conversationId !== front).slice(0, Math.max(0, free)),
        ];
        // Answered elsewhere, and over, while nobody here was listening.
        const over = waiting.filter(
          ({ task, runId }) => !task && !live.has(runId) && !runs.some(({ id }) => id === runId),
        );
        if (over.length > 0) set({ waiting: waiting.filter((item) => !over.includes(item)) });
        for (const { id, conversationId } of found)
          if (conversationId === front && !isDrawn(front, id)) void catchUp(front);
          else follow(conversationId, id);
        // It began on another device after the list was brought.
        const { recent } = get();
        if (found.some((run) => !recent.some(({ id }) => id === run.conversationId)))
          await get().reload();
      } catch {
        // It looks again in a while.
      }
    },
    loadMore: async () => {
      const mine = person;
      if (!get().more) return;
      set({ more: false });
      const next = page + 1;
      try {
        const rows = await getConversations(userId(), next, PAGE);
        if (mine !== person) return;
        page = next;
        set(({ recent }) => {
          const known = new Set(recent.map(({ id }) => id));
          return {
            recent: [
              ...recent,
              ...rows.filter(({ id }) => !known.has(id)).map((row) => rowOf(row)),
            ],
            more: rows.filter(({ nestedParentId }) => !nestedParentId).length === PAGE,
          };
        });
      } catch {
        if (mine === person) set({ more: true });
      }
    },
    forget: () => {
      person += 1;
      readAt = 0;
      met = 0;
      for (const { end, drawing } of live.values()) {
        clearTimeout(drawing);
        end.abort();
      }
      live.clear();
      lost.clear();
      keepSent(new Map());
      forgetTasks();
      forgetQueue();
      forgetUsed();
      set(NOTHING);
    },
    open: async (id) => {
      const mine = person;
      const before = get().conversations[id];
      if (before && !before.saved) return true;
      if (before?.state !== "ready") {
        const row = get().recent.find((item) => item.id === id);
        set(({ conversations }) => ({
          conversations: {
            ...conversations,
            [id]: {
              ...{ id, messages: [], tree: [], saved: true, state: "loading" },
              agent: { id: "", name: row?.agent ?? "" },
            },
          },
        }));
      }
      const asked = get().conversations[id];
      // Whatever happened here since then is newer than the answer to this question.
      const outdated = () => mine !== person || get().conversations[id] !== asked;
      try {
        const detail = await getConversationDetail(userId(), id);
        if (outdated()) return false;
        const { agent, activeRunId } = detail;
        const tree = treeFrom(detail.messages ?? [], asked.tree);
        // It stays on the version the person was reading.
        const reading = asked.messages.findLast((message) => !unsent(message))?.id;
        const leaf =
          activeRunId ??
          (reading && tree.some((message) => message.id === reading)
            ? newestAfter(tree, reading)
            : undefined);
        change(id, (now) => ({
          ...now,
          tree,
          state: "ready",
          ...{ title: detail.title, private: detail.isPrivate, archived: detail.isArchived },
          parentId: detail.nestedParentId ?? undefined,
          agent: { id: agent.id, name: agent.name },
          mode: detail.approvalMode ?? undefined,
          messages: [...lineFrom(now, tree, leaf).map(withLive), ...now.messages.filter(unsent)],
        }));
        if (!unlisted(detail) && !get().recent.some((row) => row.id === id)) {
          // Older than the part of the list that is here.
          const row = rowOf(detail);
          set(({ recent }) => ({ recent: [...recent, row].sort((a, b) => b.at - a.at) }));
        }
        if (activeRunId) follow(id, activeRunId);
      } catch (error) {
        if (outdated() || asked.state === "ready") return true;
        const gone = error instanceof ApiError && error.status === 404;
        change(id, (now) => ({ ...now, state: gone ? "missing" : stateAfter(error) }));
      }
      return true;
    },
    catchUp: async () => {
      const front = faced();
      if (front) await catchUp(front);
    },
    face: (id) => {
      set({ front: id });
      markUsed(id);
      // Only now: a call goes on with the conversation used last, and has ended by the time one is opened.
      tidy();
      for (const entry of beside(id).slice(LISTEN_BESIDE)) {
        entry.dropped = true;
        entry.end.abort();
      }
      // Until the platform has it there is nothing to listen to.
      const stop = get().conversations[id]?.saved === false ? undefined : watchTasks(id);
      return () => {
        stop?.();
        if (get().front !== id) return;
        set({ front: null });
        // The lines are free again, unless it only went to the next conversation.
        const mine = person;
        setTimeout(() => {
          if (mine === person && !get().front) void get().look();
        }, 0);
      };
    },
    allow: async (mode, opened) => {
      const mine = person;
      // One that is only beginning is the next one: it begins with what is chosen now.
      const id = opened && get().conversations[opened]?.saved ? opened : undefined;
      const before = { mode: get().mode, here: id ? get().conversations[id]?.mode : undefined };
      const show = (last: ApprovalMode, here: ApprovalMode | undefined) => {
        set({ mode: last });
        if (id) change(id, (now) => ({ ...now, mode: here }));
      };
      // The platform too begins the next conversation with the one chosen last.
      show(mode, mode);
      try {
        if (id) await setConversationApprovalMode(userId(), id, mode);
        else await setLastApprovalMode(userId(), mode);
        return true;
      } catch {
        if (mine === person) show(before.mode, before.here);
        return false;
      }
    },
    choose: (agent) =>
      set((work) => (work.agents.some(({ id }) => id === agent) ? { agent } : work)),
    hide: (hidden) => set({ hidden }),
    read: (id) =>
      set((work) => {
        const { recent } = work;
        return recent.some((item) => item.id === id && item.unread)
          ? { recent: recent.map((item) => (item.id === id ? { ...item, unread: false } : item)) }
          : work;
      }),
    keepRecap: (messageId, text) =>
      set(({ recaps }) => ({ recaps: { ...recaps, [messageId]: text } })),
    decide: async (id, decisions) => {
      const item = get().waiting.find((waiting) => waiting.id === id);
      if (item?.kind !== "approval" || item.sending) return false;
      return resume(item, {
        decision: decisions.includes("approve") ? "approve" : "reject",
        decisions: decisions.map((decision) => ({ decision })),
      });
    },
    answer: async (id, answer) => {
      const item = get().waiting.find((waiting) => waiting.id === id);
      if (item?.kind !== "question" || item.sending) return false;
      const { questions, given } = item;
      const answers = [...given, { id: questions[given.length].id, ...answer }];
      if (answers.length < questions.length) {
        changeWaiting(id, { given: answers });
        return true;
      }
      // Without a single answer the agent is told to decide by itself.
      return resume(
        item,
        answers.some(isAskUserAnswered)
          ? { decision: "approve", value: { answers } }
          : { decision: "reject" },
      );
    },
    begin: (text, files, manner) => {
      const id = nextId();
      const chosen = get().agents.find((agent) => agent.id === get().agent);
      set(({ conversations, hidden }) => ({
        // For this one only.
        hidden: false,
        conversations: {
          ...conversations,
          [id]: {
            ...{ id, messages: [], tree: [], saved: false, state: "ready", private: hidden },
            agent: { id: chosen?.id ?? "", name: chosen?.name ?? "" },
          },
        },
      }));
      get().send(id, text, files, manner);
      return id;
    },
    aside: (parentId, askedAt, text, files) => {
      const id = nextId();
      set(({ conversations }) => {
        const { agent, private: hidden } = conversations[parentId];
        const beside: Conversation = {
          ...{ id, messages: [], tree: [], saved: false, state: "ready" },
          ...{ agent, private: hidden, parentId, askedAt },
        };
        return { conversations: { ...conversations, [id]: beside } };
      });
      get().send(id, text, files);
      return id;
    },
    send: (conversationId, text, files = [], manner = {}) => {
      markUsed(conversationId);
      const message: UserMessage = {
        ...{ id: nextId(), role: "user", text, sending: true, ...manner },
        files: files.length > 0 ? files : undefined,
      };
      const { messages = [], tree = [] } = get().conversations[conversationId] ?? {};
      const last = messages.at(-1);
      const answering = last?.role === "assistant" && last.running;
      const known = answering && tree.some(({ id }) => id === last.id);
      if (!manner.spoken) {
        if (answering ? !known : messages.some((item) => item.role === "user" && item.sending))
          return false;
        if (known) {
          const { id, command, to } = message;
          putInQueue(conversationId, { id, text, command, to, sending: true });
          void deliver(conversationId, message, true);
          return true;
        }
      }
      change(conversationId, (now) => ({ ...now, messages: [...now.messages, message] }));
      void deliver(conversationId, message);
      return true;
    },
    resend: (conversationId, messageId) => {
      const words = waitingWords(conversationId).find(({ id }) => id === messageId);
      if (words?.problem) {
        const again = { ...words, sending: true, problem: undefined };
        putInQueue(conversationId, again);
        return void deliver(conversationId, { ...again, role: "user" }, true);
      }
      const found = get().conversations[conversationId]?.messages.find(
        ({ id }) => id === messageId,
      );
      if (found?.role !== "user" || !found.problem) return;
      const message: UserMessage = { ...found, sending: true, problem: undefined };
      changeMessage(conversationId, messageId, message);
      void deliver(conversationId, message);
    },
    edit: (conversationId, messageId, text) => {
      const now = get().conversations[conversationId];
      const at = now?.messages.findIndex(({ id }) => id === messageId) ?? -1;
      const old = now?.messages[at];
      if (old?.role !== "user" || !text.trim()) return;
      const message: UserMessage = {
        ...{ id: nextId(), role: "user", text, sending: true, files: old.files },
        command: old.command,
        // One that never left has nothing on the platform to take the place of.
        edits: unsent(old) ? old.edits : messageId,
      };
      change(conversationId, (before) => ({
        ...before,
        messages: [...before.messages.slice(0, at), message],
      }));
      void deliver(conversationId, message);
    },
    retry: async (conversationId, messageId) => {
      const mine = person;
      const now = get().conversations[conversationId];
      const at = now?.messages.findIndex(({ id }) => id === messageId) ?? -1;
      if (!now || at < 0 || now.messages[at].role !== "assistant") return null;
      const before = now.messages;
      const parent = now.tree.find(({ id }) => id === messageId)?.parentMessageId;
      const path = parent ? pathTo(now.tree, parent).map(({ id }) => id) : [];
      const id = nextId();
      const blank = { id, role: "assistant", timeline: createTimeline(), running: true } as const;
      change(conversationId, (then) => ({ ...then, messages: [...before.slice(0, at), blank] }));
      try {
        const started = await answerAgain(userId(), conversationId, messageId, path);
        if (mine === person) begun(conversationId, started);
        return null;
      } catch (error) {
        if (mine !== person) return null;
        // Only if nothing else happened there since.
        change(conversationId, (then) =>
          then.messages.at(-1)?.id === id ? { ...then, messages: before } : then,
        );
        return problemOf(error);
      }
    },
    turn: (conversationId, versionId) =>
      change(conversationId, (now) => ({
        ...now,
        messages: [
          ...lineFrom(now, now.tree, newestAfter(now.tree, versionId)).map(withLive),
          ...now.messages.filter(unsent),
        ],
      })),
    list: (summary) => {
      if (unlisted(summary)) return;
      const row = rowOf(summary);
      set(({ recent }) => ({
        recent: recent.some(({ id }) => id === row.id)
          ? recent.map((item) => (item.id === row.id ? row : item))
          : [row, ...recent],
      }));
    },
    stop: (conversationId) => {
      const running = get().conversations[conversationId]?.messages.findLast(
        (message) => message.role === "assistant" && message.running,
      );
      // Its end arrives like any other, with the answer's last frame.
      if (running && live.has(running.id))
        void cancelInferenceRun(userId(), running.id).catch(() => undefined);
    },
    drop: (id) =>
      set(({ recent, conversations, waiting, front }) => {
        const gone = new Set([
          id,
          ...[...recent, ...Object.values(conversations)]
            .filter(({ parentId }) => parentId === id)
            .map((item) => item.id),
        ]);
        const kept = Object.fromEntries(
          Object.entries(conversations).filter(([key]) => !gone.has(key)),
        );
        // Somebody is looking at it: the screen says that it is no more.
        if (front && gone.has(front) && conversations[front])
          kept[front] = { ...conversations[front], state: "missing", messages: [] };
        return {
          recent: recent.filter((row) => !gone.has(row.id)),
          waiting: waiting.filter((item) => !gone.has(item.conversationId)),
          conversations: kept,
        };
      }),
  };
});
