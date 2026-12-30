/**
 * A very small platform inside the phone, for someone who looks around without an account.
 *
 * It answers the same calls in the same shapes, so the app above it is the real one and
 * knows nothing of a demo. It has no network: what is done here stays here, and is
 * forgotten with the demo. What it cannot do asks for an account.
 */
import { DEFAULT_APPROVAL_MODE } from "@/core";
import { ApiError, type StandIn } from "@/shared/session";

import { askForAccount } from "./account";
import { lineTo, type Line } from "./line";
import { goOn, storyOf, tell, titleOf, type AgentEvent, type Step, type Story } from "./stories";

type Message = {
  id: string;
  sender: "user" | "ai";
  content: string;
  parentMessageId?: string;
  streamingStatus?: string;
  startedAt?: string;
  completedAt?: string;
  rawEvents: AgentEvent[];
  created_at: string;
  updated_at: string;
};
type Talk = {
  id: string;
  story: Story;
  title: string;
  at: string;
  isPrivate: boolean;
  isPinned: boolean;
  isArchived: boolean;
  isUnread: boolean;
  approvalMode?: unknown;
  messages: Message[];
};
/** An answer being written. It shares its id with its message. */
type Run = {
  talk: Talk;
  message: Message;
  parent: Message;
  left: Step[];
  lines: Set<Line>;
  timer?: ReturnType<typeof setTimeout>;
};

const AGENT = "omni";
const now = () => new Date().toISOString();
const reply = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

/** What can be done to a conversation in the list, by the last word of its address. */
const CHANGES: Record<string, (talk: Talk, body: Record<string, unknown>) => void> = {
  title: (talk, { title }) => (talk.title = String(title)),
  pin: (talk) => (talk.isPinned = true),
  unpin: (talk) => (talk.isPinned = false),
  unread: (talk) => (talk.isUnread = true),
  read: (talk) => (talk.isUnread = false),
  archive: (talk) => (talk.isArchived = true),
  unarchive: (talk) => (talk.isArchived = false),
  visibility: (talk) => (talk.isPrivate = false),
};

/** `purpose`: what the one agent is for. */
export function demoPlatform(purpose: string): StandIn {
  const agent = { id: AGENT, name: "Omni", description: purpose, isActive: true };
  const talks = new Map<string, Talk>();
  const runs = new Map<string, Run>();
  let mode: unknown = DEFAULT_APPROVAL_MODE;
  let counter = 0;
  const nextId = () => `demo-${(counter += 1)}`;

  const running = (talk: Talk) => [...runs.values()].find((run) => run.talk === talk);
  const summary = (talk: Talk) => {
    const { messages: _messages, story: _story, at, ...known } = talk;
    const active = running(talk)?.message.id;
    return {
      ...{ ...known, agent, created_at: at, updated_at: at },
      ...{ activeRunId: active, isStreaming: active !== undefined },
    };
  };
  const detail = (talk: Talk) => ({ ...summary(talk), messages: talk.messages });
  const runOf = ({ talk, message, parent }: Run) => ({
    ...{ id: message.id, assistantMessageId: message.id, parentMessageId: parent.id },
    ...{ conversationId: talk.id, status: message.streamingStatus, rawEvents: message.rawEvents },
    ...{ startedAt: message.startedAt, completedAt: message.completedAt, updatedAt: now() },
  });
  const list = (which: (talk: Talk) => boolean) => ({
    items: [...talks.values()]
      .filter(which)
      .sort((a, b) => b.at.localeCompare(a.at))
      .map(summary),
  });

  const end = (run: Run, status: string) => {
    const { message, talk } = run;
    clearTimeout(run.timer);
    runs.delete(message.id);
    message.streamingStatus = status;
    message.completedAt = now();
    if (status === "completed") talk.isUnread = true;
    const last = { type: "terminal", run: runOf(run), message, summary: summary(talk) };
    for (const line of run.lines) line.say("terminal", last);
  };
  /** Say the next thing, and then the one after it. */
  const goes = (run: Run) => {
    const step = run.left.shift();
    if (!step) return end(run, "completed");
    run.timer = setTimeout(() => {
      const event = { ...step.event, timestamp: Date.now() };
      run.message.rawEvents.push(event);
      if (event.type === "TEXT_MESSAGE_CHUNK") run.message.content += String(step.event.delta);
      const { rawEvents: _all, ...known } = runOf(run);
      for (const line of run.lines)
        line.say("event", { type: "events", run: known, events: [event] });
      if (!step.pause) goes(run);
    }, step.after);
  };

  const begin = (talk: Talk, parent: Message) => {
    const at = now();
    const message: Message = {
      ...{ id: nextId(), sender: "ai", content: "", parentMessageId: parent.id, rawEvents: [] },
      ...{ streamingStatus: "running", startedAt: at, created_at: at, updated_at: at },
    };
    talk.messages.push(message);
    talk.at = at;
    const run: Run = { talk, message, parent, left: tell(talk.story), lines: new Set() };
    runs.set(message.id, run);
    goes(run);
    return reply({ detail: detail(talk), summary: summary(talk), run: runOf(run), message });
  };
  const start = (body: Record<string, unknown>) => {
    if (body.mode === "retry") {
      const talk = talks.get(String(body.conversationId));
      const old = talk?.messages.find(({ id }) => id === body.targetMessageId);
      const parent = talk?.messages.find(({ id }) => id === old?.parentMessageId);
      if (talk && parent) return begin(talk, parent);
    }
    const { content = "" } = (body.message ?? {}) as { content?: string };
    const story = storyOf(content);
    if (body.mode !== "new" || !story) return refuse();
    const at = now();
    const talk: Talk = {
      ...{ id: nextId(), story, title: titleOf(story), at, messages: [] },
      ...{ isPrivate: body.isPrivate === true, isPinned: false, isArchived: false },
      isUnread: false,
    };
    const ask: Message = {
      ...{ id: nextId(), sender: "user", content, rawEvents: [], created_at: at, updated_at: at },
    };
    talk.messages.push(ask);
    talks.set(talk.id, talk);
    return begin(talk, ask);
  };
  const listenTo = (run: Run, signal?: AbortSignal) => {
    const line = lineTo(signal, () => run.lines.delete(line));
    run.lines.add(line);
    // All of it until now: whoever comes back may have missed some.
    line.say("snapshot", { type: "snapshot", run: runOf(run) });
    return line.response;
  };

  const aboutRuns = (id: string | undefined, what: string, options: Parameters<StandIn>[1]) => {
    if (!id) return reply([...runs.values()].map(runOf));
    const body = (options.body ?? {}) as Record<string, unknown>;
    if (id === "start") return start(body);
    const run = runs.get(id);
    if (!run) throw new ApiError(404);
    if (what === "events") return listenTo(run, options.signal);
    if (what === "cancel") end(run, "cancelled");
    if (what === "resume" && run.left.length === 0) {
      run.left = goOn(String(body.interruptId), body.decision === "approve");
      goes(run);
    }
    return reply(runOf(run));
  };
  const aboutTalks = (id: string | undefined, what: string, options: Parameters<StandIn>[1]) => {
    if (!id) return reply(list((talk) => !talk.isPinned && !talk.isArchived && !talk.isPrivate));
    if (id === "pinned") return reply(list((talk) => talk.isPinned));
    if (id === "archived") return reply(list((talk) => talk.isArchived));
    // Nothing changes on another device: the line is open and silent.
    if (id === "sidebar") return lineTo(options.signal).response;
    const talk = talks.get(id);
    if (!talk) throw new ApiError(404);
    if (what === "tasks") return reply([]);
    // Nobody asked for it, so it must not ask for an account.
    if (what === "recap") return reply({ recap: null });
    // There is nothing to tell here: the line is open and silent.
    if (what === "events") return lineTo(options.signal).response;
    const body = (options.body ?? {}) as Record<string, unknown>;
    if (what === "approval-mode") {
      talk.approvalMode = mode = body.mode;
      return reply({ mode });
    }
    if (what in CHANGES) {
      CHANGES[what](talk, body);
      return reply(summary(talk));
    }
    if (what) return other(options);
    if (options.method === "DELETE") {
      const run = running(talk);
      if (run) end(run, "cancelled");
      talks.delete(id);
      return reply(null);
    }
    return reply(detail(talk));
  };
  const refuse = (): never => {
    askForAccount();
    throw new ApiError(403);
  };
  /** What nobody asked for by hand is simply not there. Anything the person does needs an account. */
  const other = ({ method = "GET" }: Parameters<StandIn>[1]): never => {
    if (method !== "GET") return refuse();
    throw new ApiError(404);
  };

  return async (address, options) => {
    // "/api/v1/<what>/<user>/…", except for the runs, which are under their own word.
    const [, , , area, ...rest] = address.split("?")[0].split("/").map(decodeURIComponent);
    if (area === "catalog" && rest[0] === "agents" && !rest[1]) return reply([agent]);
    if (area === "conversations") return aboutTalks(rest[1], rest.slice(2).join("/"), options);
    if (area === "inference" && rest[0] === "runs")
      return aboutRuns(rest[2], rest.slice(3).join("/"), options);
    if (area === "notifications" && rest[1] === "seen") {
      const seen = talks.get(String((options.body as Record<string, unknown>).conversation_id));
      if (seen) seen.isUnread = false;
      return reply({});
    }
    if (area === "tasks" && rest[1] === "active-conversations")
      return reply({ conversationIds: [] });
    if (area === "preferences" && rest[1] === "approval-mode") {
      if (options.method === "PUT") mode = (options.body as { mode: unknown }).mode;
      return reply({ mode });
    }
    return other(options);
  };
}
