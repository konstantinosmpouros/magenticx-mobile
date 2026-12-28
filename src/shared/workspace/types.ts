/** What the screens know about the person's work: what waits for them, what runs, what was said. */
import type {
  ApprovalMode,
  AskUserAnswer,
  AskUserQuestion,
  AttachmentOut,
  MessageOut,
  RunTimeline,
} from "@/core";
import type { PickedFile } from "@/shared/attachments";

/** Why something the person said did not reach the agent. */
export type SendProblem = "offline" | "busy" | "limit" | "provider" | "failed";

/** What a paused answer needs from the person. The words of it are the agent's. */
type Waiting = {
  id: string;
  conversationId: string;
  /** The answer that is paused, and where in it. */
  runId: string;
  interruptId: string;
  threadId: string;
  /** Asked by work in the background, by this name. Then `runId` is the task's. */
  task?: string;
  /** What the person said is on its way. */
  sending?: boolean;
  problem?: SendProblem;
};

/** An agent asks before it does something. `content` is read with the core's `presentInterrupt`. */
export type ApprovalRequest = Waiting & { kind: "approval"; content: unknown };

/** An agent needs answers to go on. They leave together, after the last one. */
export type QuestionRequest = Waiting & {
  kind: "question";
  questions: AskUserQuestion[];
  given: AskUserAnswer[];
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
  /** Holds an answer seen on none of the person's screens, or they marked it so themselves. */
  unread: boolean;
  running: boolean;
  /** The person reported it, so there is nothing more to report. */
  reported?: boolean;
  /** When it began, in ms. */
  began: number;
  /** The conversation it was asked beside, and stands under. Only one level deep. */
  parentId?: string;
};

export type AgentSummary = { id: string; name: string; purpose: string };

/** Editing and answering again keep what was there before: which of them this is, and all their ids. */
export type Versions = { at: number; ids: string[] };

/** A file of a message. One the platform keeps has a `blobId`, and a `uri` only if the phone has it too. */
export type SentFile = PickedFile & { blobId?: string };

export type UserMessage = {
  id: string;
  role: "user";
  text: string;
  files?: SentFile[];
  /** Said and not written: the person is waiting to hear the answer. */
  spoken?: boolean;
  /** The command it runs, by its name on the platform. */
  command?: string;
  /** The agent it goes to, when that is not the conversation's own: it goes on with what that one made. */
  to?: string;
  /** It takes the place of this message, which stays as an earlier version. */
  edits?: string;
  versions?: Versions;
  /** Still on its way. */
  sending?: boolean;
  problem?: SendProblem;
};

/** How a message goes, besides its words. */
export type Manner = Pick<UserMessage, "spoken" | "command" | "to">;

export type AgentMessage = {
  id: string;
  role: "assistant";
  timeline: RunTimeline;
  running: boolean;
  /** Files the agent made for it. They are there once it is finished. */
  made?: AttachmentOut[];
  /** What the person thought of it. */
  liked?: boolean;
  /** The person had everything before it put into a summary, for the agent. */
  compacted?: boolean;
  versions?: Versions;
};

export type ChatMessage = UserMessage | AgentMessage;

export type Conversation = {
  id: string;
  title?: string;
  /** In no list, no search and no memory, until the person keeps it. */
  private?: boolean;
  /** Put away: it is in the archive, not in the list. */
  archived?: boolean;
  /** The conversation it was asked beside. Its agent knows that one, which never sees this. */
  parentId?: string;
  /** Up to which message of that one. Only until the platform has it. */
  askedAt?: string;
  agent: { id: string; name: string };
  state: Loading | "missing";
  /** The platform knows it. A new one is only here until its first message arrives there. */
  saved: boolean;
  messages: ChatMessage[];
  /** What its agent may do without asking, if it was ever chosen here. */
  mode?: ApprovalMode;
  /** Every version of every message, as the platform has them. `messages` is one line through it. Without the pictures themselves. */
  tree: MessageOut[];
};
