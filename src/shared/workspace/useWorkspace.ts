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
  getConversationDetail,
  getConversations,
  getSidebarConversations,
  mergeRunEvent,
  type ConversationSummary as PlatformSummary,
  type InferenceRun,
  type InferenceRunEvent,
} from "@/core";
import type { PickedFile } from "@/shared/attachments";
import { ApiError, OfflineError, useSession } from "@/shared/session";

import { loadAgents, problemOf, sendMessage } from "./api";
import { followRun } from "./follow";
import { toChatMessage, toChatMessages } from "./messages";
import type {
  AgentSummary,
  ChatMessage,
  Conversation,
  ConversationSummary,
  Loading,
  UserMessage,
  WaitingItem,
} from "./types";

const PAGE = 50;
/** Words arrive faster than a phone needs to draw them. */
const DRAW_MS = 60;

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
  /** The agent got its answer or its yes or no, so nothing waits here any more. */
  settle: (id: string) => void;
  choose: (agentId: string) => void;
  /** The person has seen what is in it. */
  read: (conversationId: string) => void;
  /** Start a conversation with the chosen agent and return its id. */
  begin: (text: string, files?: PickedFile[]) => string;
  send: (conversationId: string, text: string, files?: PickedFile[]) => void;
  /** Send a message that did not leave once more. */
  resend: (conversationId: string, messageId: string) => void;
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
  run: InferenceRun | null;
  end: AbortController;
  drawing?: ReturnType<typeof setTimeout>;
};

/** The answers this phone listens to, by the id they share with their message. */
const live = new Map<string, Live>();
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
      messages: now.messages.map((message) => (message.id === messageId ? next : message)),
    }));

  /** The list's row for what the platform says. Whether it was read is known only here. */
  const rowOf = (summary: PlatformSummary, unread?: boolean): ConversationSummary => {
    const before = get().recent.find(({ id }) => id === summary.id);
    const running = Boolean(summary.isStreaming) || Boolean(summary.hasActiveTasks);
    return {
      id: summary.id,
      title: summary.title ?? "",
      agent: summary.agent.name,
      at: Date.parse(summary.updated_at) || Date.now(),
      pinned: Boolean(summary.isPinned),
      // It finished while nobody here was listening.
      unread: unread ?? (before ? before.unread || (before.running && !running) : false),
      running,
    };
  };
  const place = (row: ConversationSummary) =>
    set(({ recent }) => ({ recent: [row, ...recent.filter(({ id }) => id !== row.id)] }));

  /** Listen to an answer until its end, drawing it as it grows. */
  const follow = (conversationId: string, runId: string) => {
    if (live.has(runId)) return;
    const mine = person;
    const entry: Live = { run: null, end: new AbortController() };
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
        entry.drawing ??= setTimeout(draw, DRAW_MS);
        return;
      }
      clearTimeout(entry.drawing);
      if (event.message) changeMessage(conversationId, runId, toChatMessage(event.message));
      if (event.summary) place(rowOf(event.summary, true));
    };
    const { signal } = entry.end;
    void followRun({ userId: userId(), runId, signal, onEvent })
      .catch(() => undefined)
      .then(() => {
        clearTimeout(entry.drawing);
        live.delete(runId);
        // Its end was lost or refused: the platform's own copy has the last word.
        const still = get().conversations[conversationId]?.messages.some(
          (message) => message.id === runId && message.role === "assistant" && message.running,
        );
        if (mine === person && still) void get().open(conversationId);
      });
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
      const { detail, summary, run } = await sendMessage(userId(), {
        agentId,
        text: message.text,
        files: message.files ?? [],
        after: before.saved && last ? { conversationId, messageId: last.id } : undefined,
      });
      if (mine !== person) return;
      const { id, agent } = detail;
      set(({ conversations, renamed }) => {
        const { [conversationId]: begun, ...others } = conversations;
        const messages = toChatMessages(detail.messages ?? [], run.id).map((item) =>
          // The phone's own pictures are already on the screen; no need to draw their copies.
          item.role === "user" && item.id === run.parentMessageId
            ? { ...item, files: message.files }
            : item,
        );
        const conversation: Conversation = {
          ...{ id, saved: true, state: "ready" },
          messages: [
            ...messages,
            ...begun.messages.filter((item) => item.id !== message.id && unsent(item)),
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
      } catch (error) {
        // What is already on the screen stays: old is better than nothing.
        if (mine === person && get().state !== "ready") set({ state: stateAfter(error) });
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
              ...{ id, messages: [], saved: true, state: "loading" },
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
        change(id, (now) => ({
          ...now,
          state: "ready",
          agent: { id: agent.id, name: agent.name },
          messages: [
            ...toChatMessages(detail.messages ?? [], activeRunId).map(withLive),
            ...now.messages.filter(unsent),
          ],
        }));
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
    settle: (id) => set(({ waiting }) => ({ waiting: waiting.filter((item) => item.id !== id) })),
    begin: (text, files) => {
      const id = nextId();
      const chosen = get().agents.find((agent) => agent.id === get().agent);
      set(({ conversations }) => ({
        conversations: {
          ...conversations,
          [id]: {
            ...{ id, messages: [], saved: false, state: "ready" },
            agent: { id: chosen?.id ?? "", name: chosen?.name ?? "" },
          },
        },
      }));
      get().send(id, text, files);
      return id;
    },
    send: (conversationId, text, files = []) => {
      const message: UserMessage = {
        ...{ id: nextId(), role: "user", text, sending: true },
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
    stop: (conversationId) => {
      const running = get().conversations[conversationId]?.messages.findLast(
        (message) => message.role === "assistant" && message.running,
      );
      // Its end arrives like any other, with the answer's last frame.
      if (running) void cancelInferenceRun(userId(), running.id).catch(() => undefined);
    },
  };
});
