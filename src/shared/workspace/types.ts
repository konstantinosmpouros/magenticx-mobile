/** What the screens know about the person's work: what waits for them, what runs, what was said. */
import type { RunTimeline } from "@/core";
import type { PickedFile } from "@/shared/attachments";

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

/** Work still going on in a conversation. */
export type RunningJob = { step: string; done: number; total: number };

export type Day = "today" | "yesterday" | "week";

export type ConversationSummary = {
  id: string;
  title: string;
  agent: string;
  day: Day;
  /** Holds a message the person has not seen. */
  unread: boolean;
  running: boolean;
};

export type AgentSummary = { id: string; name: string; purpose: string };

export type ChatMessage =
  | { id: string; role: "user"; text: string; files?: PickedFile[] }
  | { id: string; role: "assistant"; timeline: RunTimeline; running: boolean };

export type Conversation = {
  id: string;
  agent: string;
  messages: ChatMessage[];
  /** A next step the agent offers. */
  suggestion?: string;
  job?: RunningJob;
};

export type VoiceLines = { question: string; reply: string };
