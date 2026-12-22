/** What the screens know about the person's work: what waits for them, what runs, what was said. */
import type { RunTimeline } from "@/core";

/** An agent asks before it does something out in the world. */
export type ApprovalRequest = {
  kind: "approval";
  id: string;
  agent: string;
  ask: string;
  ago: string;
  /** What will happen, in full: the person must be able to check it before saying yes. */
  fields: { label: string; value: string }[];
  body: string;
  file?: string;
  /** Said once it is done. */
  confirmation: string;
};

/** An agent needs an answer to go on. */
export type QuestionRequest = {
  kind: "question";
  id: string;
  agent: string;
  ask: string;
  ago: string;
  options: string[];
};

export type WaitingItem = ApprovalRequest | QuestionRequest;

export type RunningJob = { id: string; title: string; step: string; done: number; total: number };

export type ConversationSummary = {
  id: string;
  title: string;
  agent: string;
  when: string;
  unread: boolean;
};

export type AgentSummary = { id: string; name: string; purpose: string };

export type ChatMessage =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; timeline: RunTimeline; running: boolean };

export type Conversation = {
  id: string;
  agent: string;
  messages: ChatMessage[];
  /** A next step the agent offers. */
  suggestion?: string;
};

export type VoiceLines = { agent: string; question: string; reply: string };
