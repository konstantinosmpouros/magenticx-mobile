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

/** How far something the platform holds has come: here, on its way, or not reachable. */
export type Loading = "loading" | "ready" | "offline" | "failed";

export type ConversationSummary = {
  id: string;
  title: string;
  agent: string;
  /** When something last happened in it, in ms. */
  at: number;
  pinned: boolean;
  /** Holds an answer the person has not seen. */
  unread: boolean;
  running: boolean;
};

export type AgentSummary = { id: string; name: string; purpose: string };

/** Why a message did not leave. */
export type SendProblem = "offline" | "busy" | "limit" | "provider" | "failed";

export type UserMessage = {
  id: string;
  role: "user";
  text: string;
  files?: PickedFile[];
  /** Still on its way. */
  sending?: boolean;
  problem?: SendProblem;
};

export type AgentMessage = {
  id: string;
  role: "assistant";
  timeline: RunTimeline;
  running: boolean;
};

export type ChatMessage = UserMessage | AgentMessage;

export type Conversation = {
  id: string;
  agent: { id: string; name: string };
  state: Loading | "missing";
  /** The platform knows it. A new one is only here until its first message arrives there. */
  saved: boolean;
  messages: ChatMessage[];
};
