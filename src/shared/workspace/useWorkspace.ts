/**
 * The person's work, shared by every screen.
 *
 * Today it holds the sample. When the app signs in, the same actions call the
 * bridge and the screens stay as they are.
 */
import { create } from "zustand";

import { createTimeline, finalizeTimeline, reduceTimelineEvents } from "@/core";

import { sampleWork, type SampleWork } from "./sample";
import type {
  AgentSummary,
  ChatMessage,
  Conversation,
  ConversationSummary,
  RunningJob,
  VoiceLines,
  WaitingItem,
} from "./types";

const THINKING_MS = 1300;
const WORD_MS = 70;

type Workspace = {
  waiting: WaitingItem[];
  running: RunningJob[];
  recent: ConversationSummary[];
  agents: AgentSummary[];
  conversations: Record<string, Conversation>;
  voice: VoiceLines;
  loadSample: (language: string) => void;
  /** The agent got its answer or its yes or no, so nothing waits here any more. */
  settle: (id: string) => void;
  /** Start an empty conversation with an agent and return its id. */
  begin: (agent: string) => string;
  send: (conversationId: string, text: string) => void;
};

let replies: SampleWork["replies"] = { suggested: "", other: "" };
let counter = 0;
const nextId = () => `local-${(counter += 1)}`;

export const useWorkspace = create<Workspace>()((set, get) => {
  const change = (id: string, edit: (now: Conversation) => Conversation) =>
    set(({ conversations }) => {
      const now = conversations[id];
      return now ? { conversations: { ...conversations, [id]: edit(now) } } : {};
    });

  /** Stream a sample answer the way the bridge does: word by word, as events. */
  const reply = (conversationId: string, text: string) => {
    const id = nextId();
    const update = (message: ChatMessage) =>
      change(conversationId, (now) => ({
        ...now,
        messages: now.messages.map((item) => (item.id === id ? message : item)),
      }));
    let timeline = createTimeline();
    change(conversationId, (now) => ({
      ...now,
      messages: [...now.messages, { id, role: "assistant", timeline, running: true }],
    }));
    const words = text.split(/(?<=\s)/);
    const step = (index: number) => {
      if (index === words.length) {
        update({
          id,
          role: "assistant",
          timeline: finalizeTimeline(timeline, "completed"),
          running: false,
        });
        return;
      }
      timeline = reduceTimelineEvents(timeline, [
        { type: "TEXT_MESSAGE_CHUNK", delta: words[index] },
      ]);
      update({ id, role: "assistant", timeline, running: true });
      setTimeout(() => step(index + 1), WORD_MS);
    };
    setTimeout(() => step(0), THINKING_MS);
  };

  return {
    waiting: [],
    running: [],
    recent: [],
    agents: [],
    conversations: {},
    voice: { agent: "", question: "", reply: "" },
    loadSample: (language) => {
      const { conversation, replies: words, ...work } = sampleWork(language);
      replies = words;
      set({
        ...work,
        conversations: Object.fromEntries(
          work.recent.map(({ id, agent }) => [id, { ...conversation, id, agent }]),
        ),
      });
    },
    settle: (id) => set(({ waiting }) => ({ waiting: waiting.filter((item) => item.id !== id) })),
    begin: (agent) => {
      const id = nextId();
      set(({ conversations }) => ({
        conversations: { ...conversations, [id]: { id, agent, messages: [] } },
      }));
      return id;
    },
    send: (conversationId, text) => {
      const suggested = get().conversations[conversationId]?.suggestion === text;
      change(conversationId, (now) => ({
        ...now,
        suggestion: undefined,
        messages: [...now.messages, { id: nextId(), role: "user", text }],
      }));
      reply(conversationId, suggested ? replies.suggested : replies.other);
    },
  };
});
