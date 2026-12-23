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
  getActiveInferenceRuns,
  getConversationDetail,
  getConversations,
  getSidebarConversations,
  isAskUserAnswered,
  isDecisionInFlight,
  markDecisionSent,
  mergeRunEvent,
  nextDecisionDeadline,
  pendingTimelineInterrupts,
  pruneExpiredDecisions,
  resumeInferenceRun,
  settleDecisionsForRun,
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
import { followRun } from "./follow";
import { newestAfter, pathTo, toChatMessage, toChatMessages } from "./messages";
import type {
  AgentSummary,
  ChatMessage,
  Conversation,
  ConversationSummary,
  Loading,
  SendProblem,
  UserMessage,
  WaitingItem,
} from "./types";
import { waitingIn } from "./waiting";

const PAGE = 50;
/** Words arrive faster than a phone needs to draw them. */
const DRAW_MS = 60;
/**
 * How many answers are listened to without being asked for, to know what waits in them.
 * Android holds five connections to one place at a time: the rest are for the person.
 */
const LISTEN = 3;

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
  /** The id the platform gave to a conversation that began here under another. */
  renamed: Record<string, string>;
};

type Workspace = Work & {
  /** Ask for the lists, again when they are already here. */
  load: () => Promise<void>;
  loadMore: () => Promise<void>;
  /** Forget everything: somebody else may sign in. */
  forget: () => void;
  /** Bring a conversation's messages, and follow its answer if one is being written. */
  open: (conversationId: string) => Promise<void>;
  /** Find the answers being written that began elsewhere, and listen to them. */
  look: () => Promise<void>;
  /** Yes or no, to each thing the agent asked to do. False when it did not get there. */
  decide: (id: string, decisions: ("approve" | "reject")[]) => Promise<boolean>;
  /** Answer the next of the agent's questions. Nothing chosen or written leaves it to the agent. */
  answer: (id: string, answer: Omit<AskUserAnswer, "id">) => Promise<boolean>;
  choose: (agentId: string) => void;
  /** The person has seen what is in it. */
  read: (conversationId: string) => void;
  /** Start a conversation with the chosen agent and return its id. */
  begin: (text: string, files?: PickedFile[], spoken?: boolean) => string;
  send: (conversationId: string, text: string, files?: PickedFile[], spoken?: boolean) => void;
  /** Send a message that did not leave once more. */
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
};

const NOTHING: Work = {
  state: "loading",
  waiting: [],
  recent: [],
  more: false,
  agents: [],
  agent: "",
  conversations: {},
  renamed: {},
};

type Live = {
  conversationId: string;
  run: InferenceRun | null;
  end: AbortController;
  drawing?: ReturnType<typeof setTimeout>;
};

/** The answers this phone listens to, by the id they share with their message. */
const live = new Map<string, Live>();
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
const nextId = () => `local-${(counter += 1)}`;

const userId = () => {
  const { user } = useSession.getState();
  if (!user) throw new ApiError(401);
  return user.id;
};
/** Written here and not on the platform: on its way, or stopped by a problem. */
const unsent = (message: ChatMessage) =>
  message.role === "user" && Boolean(message.sending || message.problem);
/** An answer already being drawn keeps its words when the platform's copy, still empty, arrives. */
const withLive = (message: ChatMessage): ChatMessage => {
  const timeline = live.get(message.id)?.run?.timeline;
  return message.role === "assistant" && message.running && timeline
    ? { ...message, timeline }
    : message;
};
const stateAfter = (error: unknown): Loading =>
  error instanceof OfflineError ? "offline" : "failed";

export const useWorkspace = create<Workspace>()((set, get) => {
  const change = (id: string, edit: (now: Conversation) => Conversation) =>
    set(({ conversations }) => {
      const now = conversations[id];
      return now ? { conversations: { ...conversations, [id]: edit(now) } } : {};
    });
  const changeMessage = (id: string, messageId: string, next: ChatMessage) =>
    change(id, (now) => ({
      ...now,
      messages: now.messages.map((message) =>
        message.id === messageId
          ? ({ versions: message.versions, ...next } as ChatMessage)
          : message,
      ),
    }));
  /** The platform's last word on an answer, for when the person comes back to it from another version. */
  const keep = (id: string, message: MessageOut) =>
    change(id, (now) => ({
      ...now,
      tree: now.tree.map((other) => (other.id === message.id ? message : other)),
    }));

  /** The list's row for what the platform says. Whether it was read is known only here. */
  const rowOf = (
    summary: Omit<PlatformSummary, "created_at" | "updated_at"> & { updated_at: string | Date },
    unread?: boolean,
  ): ConversationSummary => {
    const before = get().recent.find(({ id }) => id === summary.id);
    const running = Boolean(summary.isStreaming) || Boolean(summary.hasActiveTasks);
    return {
      id: summary.id,
      title: summary.title ?? "",
      agent: summary.agent.name,
      at: new Date(summary.updated_at).getTime() || Date.now(),
      pinned: Boolean(summary.isPinned),
      // It finished while nobody here was listening.
      unread: unread ?? (before ? before.unread || (before.running && !running) : false),
      running,
    };
  };
  const place = (row: ConversationSummary) =>
    set(({ recent }) => ({ recent: [row, ...recent.filter(({ id }) => id !== row.id)] }));

  const changeWaiting = (id: string, edit: Partial<WaitingItem>) =>
    set(({ waiting }) => ({
      waiting: waiting.map((item) =>
        item.id === id ? ({ ...item, ...edit } as WaitingItem) : item,
      ),
    }));

  /** Bring the list of what waits in step with one answer. */
  const wait = (runId: string) => {
    const { waiting } = get();
    const entry = live.get(runId);
    const mine = waiting.filter((item) => item.runId === runId);
    const isSent = (interruptId: string) =>
      isDecisionInFlight(sent, runId, interruptId, Date.now());
    const next = entry?.run ? waitingIn(entry.run, entry.conversationId, mine, isSent) : [];
    if (next.length === mine.length && next.every((item, index) => item === mine[index])) return;
    set({ waiting: [...waiting.filter((item) => item.runId !== runId), ...next] });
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
      },
      Math.max(0, deadline - Date.now()) + 50,
    );
  };

  /** Tell a paused answer what the person said. */
  const resume = async (
    { id, runId, interruptId, threadId }: WaitingItem,
    said: Pick<ResumeInferenceRunBody, "decision" | "decisions" | "value">,
  ): Promise<boolean> => {
    const mine = person;
    changeWaiting(id, { sending: true, problem: undefined });
    try {
      await resumeInferenceRun(userId(), runId, { interruptId, threadId, ...said });
      if (mine !== person) return false;
      keepSent(markDecisionSent(sent, runId, interruptId, Date.now()));
      wait(runId);
      return true;
    } catch (error) {
      if (mine === person) changeWaiting(id, { sending: false, problem: problemOf(error) });
      return false;
    }
  };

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
      entry.run = mergeRunEvent(entry.run, event);
      if (event.type !== "terminal") {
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
        keep(conversationId, event.message);
        changeMessage(conversationId, runId, toChatMessage(event.message));
      }
      if (event.summary) place(rowOf(event.summary, true));
    };
    const { signal } = entry.end;
    void followRun({ userId: userId(), runId, signal, onEvent })
      .catch(() => undefined)
      .then(() => {
        clearTimeout(entry.drawing);
        live.delete(runId);
        if (mine === person) wait(runId);
        // Its end was lost or refused: the platform's own copy has the last word.
        const still = get().conversations[conversationId]?.messages.some(
          (message) => message.id === runId && message.role === "assistant" && message.running,
        );
        if (mine === person && still) void get().open(conversationId);
      });
  };

  /** The platform began an answer: the conversation is what it says now, and the answer is followed. */
  const begun = (
    conversationId: string,
    { detail, summary, run }: InferenceStartResponse,
    message?: UserMessage,
  ) => {
    const { id, agent } = detail;
    const tree = detail.messages ?? [];
    set(({ conversations, renamed }) => {
      const { [conversationId]: before, ...others } = conversations;
      const messages = toChatMessages(tree, run.id).map((item) =>
        // The phone's own pictures are already on the screen; no need to draw their copies.
        message && item.role === "user" && item.id === run.parentMessageId
          ? { ...item, files: message.files }
          : item,
      );
      const conversation: Conversation = {
        ...{ id, saved: true, state: "ready", tree },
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
    place(rowOf(summary, false));
    follow(id, run.id);
  };

  /** Bring one of the person's messages to the platform, and listen to the answer. */
  const deliver = async (conversationId: string, message: UserMessage) => {
    const mine = person;
    try {
      const before = get().conversations[conversationId];
      // Opened without a network: there was no agent to choose yet.
      if (!before.agent.id && !get().agent) await get().load();
      const agentId = before.agent.id || get().agent;
      if (!agentId) throw new OfflineError("No agent yet");
      const last = before.messages.findLast((item) => !unsent(item));
      const started = await sendMessage(userId(), {
        agentId,
        text: message.text,
        files: message.files ?? [],
        spoken: message.spoken,
        after: before.saved && last ? { conversationId, messageId: last.id } : undefined,
        edits: message.edits ? { conversationId, messageId: message.edits } : undefined,
      });
      if (mine === person) begun(conversationId, started, message);
    } catch (error) {
      if (mine !== person) return;
      changeMessage(conversationId, message.id, {
        ...message,
        sending: false,
        problem: problemOf(error),
      });
    }
  };

  return {
    ...NOTHING,
    load: async () => {
      const mine = person;
      if (get().state !== "ready") set({ state: "loading" });
      try {
        const [agents, rows] = await Promise.all([
          loadAgents(),
          getSidebarConversations(userId(), PAGE),
        ]);
        if (mine !== person) return;
        page = 1;
        set(({ agent }) => ({
          state: "ready",
          agents,
          agent: agents.some(({ id }) => id === agent) ? agent : (agents[0]?.id ?? ""),
          recent: rows.map((row) => rowOf(row)),
          more: rows.filter(({ isPinned }) => !isPinned).length === PAGE,
        }));
        void get().look();
      } catch (error) {
        // What is already on the screen stays: old is better than nothing.
        if (mine === person && get().state !== "ready") set({ state: stateAfter(error) });
      }
    },
    look: async () => {
      const mine = person;
      try {
        const runs = await getActiveInferenceRuns(userId());
        if (mine !== person) return;
        const found = runs
          .filter(({ id }) => !live.has(id))
          .slice(0, Math.max(0, LISTEN - live.size));
        for (const { id, conversationId } of found) follow(conversationId, id);
        // It began on another device after the list was brought.
        const { recent } = get();
        if (found.some((run) => !recent.some(({ id }) => id === run.conversationId)))
          await get().load();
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
            more: rows.length === PAGE,
          };
        });
      } catch {
        if (mine === person) set({ more: true });
      }
    },
    forget: () => {
      person += 1;
      for (const { end, drawing } of live.values()) {
        clearTimeout(drawing);
        end.abort();
      }
      live.clear();
      keepSent(new Map());
      set(NOTHING);
    },
    open: async (id) => {
      const mine = person;
      const before = get().conversations[id];
      if (before && !before.saved) return;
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
        if (outdated()) return;
        const { agent, activeRunId } = detail;
        const tree = detail.messages ?? [];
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
          agent: { id: agent.id, name: agent.name },
          messages: [...toChatMessages(tree, leaf).map(withLive), ...now.messages.filter(unsent)],
        }));
        if (!get().recent.some((row) => row.id === id)) {
          // Older than the part of the list that is here.
          const row = rowOf(detail);
          set(({ recent }) => ({ recent: [...recent, row].sort((a, b) => b.at - a.at) }));
        }
        if (activeRunId) follow(id, activeRunId);
      } catch (error) {
        if (outdated() || asked.state === "ready") return;
        const gone = error instanceof ApiError && error.status === 404;
        change(id, (now) => ({ ...now, state: gone ? "missing" : stateAfter(error) }));
      }
    },
    choose: (agent) =>
      set(({ agents }) => (agents.some(({ id }) => id === agent) ? { agent } : {})),
    read: (id) =>
      set(({ recent }) =>
        recent.some((item) => item.id === id && item.unread)
          ? { recent: recent.map((item) => (item.id === id ? { ...item, unread: false } : item)) }
          : {},
      ),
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
    begin: (text, files, spoken) => {
      const id = nextId();
      const chosen = get().agents.find((agent) => agent.id === get().agent);
      set(({ conversations }) => ({
        conversations: {
          ...conversations,
          [id]: {
            ...{ id, messages: [], tree: [], saved: false, state: "ready" },
            agent: { id: chosen?.id ?? "", name: chosen?.name ?? "" },
          },
        },
      }));
      get().send(id, text, files, spoken);
      return id;
    },
    send: (conversationId, text, files = [], spoken) => {
      const message: UserMessage = {
        ...{ id: nextId(), role: "user", text, sending: true, spoken },
        files: files.length > 0 ? files : undefined,
      };
      change(conversationId, (now) => ({ ...now, messages: [...now.messages, message] }));
      void deliver(conversationId, message);
    },
    resend: (conversationId, messageId) => {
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
          ...toChatMessages(now.tree, newestAfter(now.tree, versionId)).map(withLive),
          ...now.messages.filter(unsent),
        ],
      })),
    list: (summary) => {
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
  };
});
