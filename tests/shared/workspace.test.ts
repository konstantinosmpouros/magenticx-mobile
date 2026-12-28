/** The person's work: asked from the platform, sent to it, followed live, and forgotten with the sign-out. */
import { byDay } from "@/features/conversations/search";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import {
  markUnread,
  pin,
  rate,
  remove,
  rename,
  share,
  stopTask,
  useTasks,
  useWorkspace,
  type AgentMessage,
} from "@/shared/workspace";

import { answer, LiveAnswer, platform, Refusal } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("@/shared/workspace/readFile", () => ({ readBase64: async () => "aGk=" }));

const NOW = "2026-12-22T10:00:00Z";
const AGENT = { id: "a1", name: "Omni", description: "Anything", icon: "bot", isActive: true };
const summary = (id: string, more = {}) => ({
  ...{ id, title: `Title ${id}`, agent: AGENT, isPrivate: false, created_at: NOW, updated_at: NOW },
  ...more,
});
const message = (id: string, sender: string, content: string, more = {}) => ({
  ...{ id, sender, content, created_at: NOW, updated_at: NOW, attachments: [], rawEvents: [] },
  ...more,
});
const text = (delta: string) => ({ type: "TEXT_MESSAGE_CHUNK", delta });
const run = (status: string) => ({
  ...{ id: "ai", userId: "u1", conversationId: "c1", assistantMessageId: "ai", status },
  ...{ parentMessageId: "me", startedAt: NOW, updatedAt: NOW, messagePath: [], rawEvents: [] },
});
const ME = message("me", "user", "Hello");
const WRITING = message("ai", "ai", "", { parentMessageId: "me", streamingStatus: "running" });
const WRITTEN = message("ai", "ai", "Hi Maria", {
  ...{ parentMessageId: "me", streamingStatus: "completed", rawEvents: [text("Hi Maria")] },
});
const STARTED = {
  detail: { ...summary("c1"), messages: [ME, WRITING], activeRunId: "ai" },
  summary: summary("c1", { activeRunId: "ai", isStreaming: true }),
  ...{ run: run("running"), message: WRITING },
};
const END = {
  ...{ type: "terminal", run: run("completed"), message: WRITTEN },
  summary: summary("c1", { isUnread: true }),
};
const LIST = "/inference/runs/u1";
const RESUME = "/inference/runs/u1/ai/resume";
const pause = (id: string, value: unknown) => ({
  type: "CUSTOM",
  name: "HITL_INTERRUPT",
  value: { thread_id: "thread", interrupt: { id, value } },
});
const WRITE = { action_requests: [{ name: "write_file", args: { file_path: "a.md" } }] };
const events = (...said: unknown[]) => ({
  ...{ type: "events", run: run("running"), events: said },
});
const EVENTS = "/inference/runs/u1/ai/events";

const work = () => useWorkspace.getState();
const wait = (ms = 20) => jest.advanceTimersByTimeAsync(ms);
const words = (id: string) =>
  work()
    .conversations[id].messages.filter((item): item is AgentMessage => item.role === "assistant")
    .flatMap(({ timeline }) => timeline.blocks)
    .map((block) => (block.kind === "content" ? block.text : ""))
    .join("");
const starts = () => platform.calls.filter(({ path }) => path.endsWith("/start"));

let live: LiveAnswer[];

beforeEach(async () => {
  jest.useFakeTimers();
  live = [];
  platform.reset({
    "/catalog/agents": () => [AGENT, { ...AGENT, id: "a2", name: "Off", isActive: false }],
    "/conversations/u1/pinned": () => ({ items: [summary("p1", { isPinned: true })] }),
    "/conversations/u1": () => ({ items: [summary("c1"), summary("c2")] }),
    "/conversations/u1/c1": () => ({ ...summary("c1"), messages: [ME, WRITTEN] }),
    [LIST]: () => [],
    "/inference/runs/u1/start": () => STARTED,
    "/inference/runs/u1/ai/cancel": () => run("cancelling"),
    [EVENTS]: () => {
      live.push(new LiveAnswer());
      return live.at(-1);
    },
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  work().forget();
});
afterEach(() => {
  work().forget();
  jest.useRealTimers();
});

it("brings the conversations and the agents that can answer", async () => {
  await work().load();
  expect(work()).toMatchObject({ state: "ready", agent: "a1", more: false });
  expect(work().agents.map(({ name }) => name)).toEqual(["Omni"]);
  expect(work().recent.map(({ id, pinned }) => [id, pinned])).toEqual([
    ["p1", true],
    ["c1", false],
    ["c2", false],
  ]);
});

it("says when there is no connection, and keeps what is already here when it is lost later", async () => {
  platform.offline = true;
  await work().load();
  expect(work().state).toBe("offline");
  platform.offline = false;
  await work().load();
  platform.offline = true;
  await wait(16_000);
  await work().load();
  expect(work()).toMatchObject({
    state: "ready",
    recent: [{ id: "p1" }, { id: "c1" }, { id: "c2" }],
  });
});

it("puts conversations under their day", () => {
  const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
  const row = (id: string, when: number, pinned = false) => ({
    ...{ id, title: id, agent: "Omni", at: when, pinned, unread: false, running: false },
    began: when,
  });
  const all = [
    row("pin", at(1), true),
    row("a", at(22, 0)),
    row("b", at(21, 23)),
    row("c", at(15)),
    row("d", at(14)),
  ];
  const days = byDay(all, "", [], new Date(2026, 11, 22, 9)).map(({ day, data }) => [
    day,
    data[0].item.id,
  ]);
  expect(days).toEqual([
    ["pinned", "pin"],
    ["today", "a"],
    ["yesterday", "b"],
    ["week", "c"],
    ["older", "d"],
  ]);
});

it("starts a conversation and draws the answer as it is written", async () => {
  await work().load();
  const files = [{ id: "f", uri: "file:///x", name: "x.png", mime: "image/png", image: true }];
  const kept = { id: "s", blobId: "b", name: "x.png", mime: "image/png", data: "aGk=" };
  platform.answers["/inference/runs/u1/start"] = () => ({
    ...STARTED,
    detail: { ...STARTED.detail, messages: [{ ...ME, attachments: [kept] }, WRITING] },
  });
  const begun = work().begin("Hello", files);
  await wait();
  expect(starts()[0].body).toMatchObject({
    ...{ mode: "new", agentId: "a1", isPrivate: false },
    message: {
      content: "Hello",
      attachments: [{ name: "x.png", mime: "image/png", dataB64: "aGk=" }],
    },
  });
  // The screen opened it under its first name, and goes on with the platform's.
  expect(work().renamed[begun]).toBe("c1");
  expect(work().conversations.c1.messages[0]).toMatchObject({
    text: "Hello",
    // The platform's file, with the picture the phone already has.
    files: [{ id: "s", blobId: "b", uri: "file:///x", image: true }],
  });
  // The picture itself, many times the size of its message, is not kept.
  expect(JSON.stringify(work().conversations.c1)).not.toContain("aGk=");

  live[0].say("event", { type: "events", run: run("running"), events: [text("Hi ")] }, "1-0");
  await wait(100);
  expect(words("c1")).toBe("Hi ");
  live[0].say("terminal", END);
  await wait();
  expect(words("c1")).toBe("Hi Maria");
  expect(work().conversations.c1.messages[1]).toMatchObject({ running: false });
  expect(work().recent[0]).toMatchObject({ id: "c1", running: false, unread: true });
});

it("goes on from the last event after a lost connection", async () => {
  await work().load();
  work().begin("Hello");
  await wait();
  live[0].say("event", { type: "events", run: run("running"), events: [text("Hi ")] }, "7-0");
  live[0].drop();
  await wait(600);
  expect(platform.calls.filter(({ path }) => path === EVENTS).map(({ query }) => query)).toEqual([
    "",
    "?since=7-0",
  ]);
  live[1].say("event", { type: "events", run: run("running"), events: [text("Maria")] }, "8-0");
  await wait(100);
  expect(words("c1")).toBe("Hi Maria");
});

it("notices a connection that died without a word", async () => {
  await work().load();
  work().begin("Hello");
  await wait();
  await wait(39_000);
  expect(live).toHaveLength(1);
  await wait(2000);
  expect(live).toHaveLength(2);
});

it("answers in a conversation after its last message, and stops when asked", async () => {
  await work().load();
  await work().open("c1");
  expect(words("c1")).toBe("Hi Maria");
  work().send("c1", "And now?");
  await wait();
  expect(starts()[0].body).toMatchObject({
    ...{ mode: "send", conversationId: "c1", parentMessageId: "ai", agentId: "a1" },
  });
  work().stop("c1");
  await wait();
  expect(platform.calls.at(-1)).toMatchObject({
    path: "/inference/runs/u1/ai/cancel",
    method: "POST",
  });
});

it("keeps a message that did not leave, says why, and sends it again", async () => {
  await work().load();
  platform.offline = true;
  const begun = work().begin("Hello");
  await wait();
  const [message] = work().conversations[begun].messages;
  expect(message).toMatchObject({ text: "Hello", problem: "offline", sending: false });

  platform.offline = false;
  platform.answers["/inference/runs/u1/start"] = () => new Refusal(409, "provider_inactive");
  work().resend(begun, message.id);
  await wait();
  expect(work().conversations[begun].messages[0]).toMatchObject({ problem: "provider" });

  platform.answers["/inference/runs/u1/start"] = () => STARTED;
  work().resend(begun, message.id);
  await wait();
  expect(work().conversations.c1.messages.map(({ id }) => id)).toEqual(["me", "ai"]);
});

it("finds what waits in an answer that began on another device, and says yes to it", async () => {
  platform.answers[LIST] = () => [run("running")];
  platform.answers[RESUME] = () => run("running");
  await work().load();
  await wait();
  expect(platform.calls.find(({ path }) => path === LIST)?.query).toBe("?status=active");
  live[0].say("event", events(pause("i1", WRITE), pause("i2", WRITE)), "1-0");
  await wait();
  expect(work().waiting.map(({ id }) => id)).toEqual(["ai.i1", "ai.i2"]);
  expect(work().waiting[0]).toMatchObject({ kind: "approval", conversationId: "c1" });

  expect(await work().decide("ai.i1", ["approve"])).toBe(true);
  expect(platform.calls.at(-1)?.body).toMatchObject({
    ...{ interruptId: "i1", threadId: "thread", decision: "approve" },
    decisions: [{ decision: "approve" }],
  });
  expect(work().waiting.map(({ id }) => id)).toEqual(["ai.i2"]);
  live[0].say("terminal", END);
  await wait();
  expect(work().waiting).toEqual([]);
});

it("shows a request again when the answer never goes on, and never decides twice", async () => {
  platform.answers[LIST] = () => [run("running")];
  platform.answers[RESUME] = () => run("running");
  await work().load();
  await wait();
  live[0].say("event", events(pause("i1", WRITE)), "1-0");
  await wait();
  const twice = [work().decide("ai.i1", ["approve"]), work().decide("ai.i1", ["reject"])];
  expect(await Promise.all(twice)).toEqual([true, false]);
  expect(work().waiting).toEqual([]);
  await wait(21_000);
  expect(work().waiting).toMatchObject([{ id: "ai.i1" }]);
  expect(work().waiting[0].sending).toBeUndefined();
});

it("keeps a question with its answers when they do not arrive", async () => {
  platform.answers[LIST] = () => [run("running")];
  await work().load();
  await wait();
  const questions = [
    { id: "q1", question: "Where?" },
    { id: "q2", question: "When?" },
  ];
  live[0].say("event", events(pause("i1", { type: "ask_user", questions })), "1-0");
  await wait();
  await work().answer("ai.i1", { selected: [], text: "Athens" });
  platform.offline = true;
  expect(await work().answer("ai.i1", { selected: [], text: "Today" })).toBe(false);
  expect(work().waiting).toMatchObject([
    { problem: "offline", sending: false, given: [{ id: "q1", text: "Athens" }] },
  ]);
  platform.offline = false;
  platform.answers[RESUME] = () => run("running");
  expect(await work().answer("ai.i1", { selected: [], text: "Today" })).toBe(true);
  expect(platform.calls.at(-1)?.body).toMatchObject({
    decision: "approve",
    value: { answers: [{ text: "Athens" }, { text: "Today" }] },
  });
});

it("listens to a few answers only, and leaves lines free for the person", async () => {
  const ids = ["r1", "r2", "r3", "r4", "r5"];
  platform.answers[LIST] = () => ids.map((id) => ({ ...run("running"), id }));
  for (const id of ids)
    platform.answers[`/inference/runs/u1/${id}/events`] = platform.answers[EVENTS];
  await work().load();
  await work().look();
  await wait();
  expect(live).toHaveLength(3);

  // A conversation in front needs lines of its own.
  const open = () => live.filter((line) => !line.ended).length;
  const leave = work().face("c2");
  await wait();
  expect(open()).toBe(1);
  leave();
  await wait();
  expect(open()).toBe(3);
});

it("shows the newest branch, without the platform's own notes", async () => {
  platform.answers["/conversations/u1/c1"] = () => ({
    ...summary("c1"),
    messages: [
      ME,
      message("old", "ai", "Old", { parentMessageId: "me", rawEvents: [text("Old")] }),
      message("new", "ai", "New", {
        ...{ parentMessageId: "me", created_at: "2026-12-22T10:05:00Z", rawEvents: [text("New")] },
      }),
      message("note", "user", "task done", {
        ...{
          parentMessageId: "new",
          created_at: "2026-12-22T10:06:00Z",
          kind: "task_notification",
        },
      }),
    ],
  });
  await work().open("c1");
  expect(work().conversations.c1.messages.map(({ id }) => id)).toEqual(["me", "new"]);
});

it("says when a conversation is gone", async () => {
  await work().open("c9");
  expect(work().conversations.c9.state).toBe("missing");
});

it("gives nothing of one person to the next", async () => {
  await work().load();
  const late = work().open("c1");
  work().forget();
  await late;
  expect(work()).toMatchObject({ recent: [], agents: [], conversations: {} });
});

/** A message said twice, and the first time answered twice. */
const LATER = (minute: number) => `2026-12-22T10:0${minute}:00Z`;
const BRANCHES = [
  ME,
  message("a1", "ai", "One", { parentMessageId: "me", rawEvents: [text("One")] }),
  message("a2", "ai", "Two", {
    ...{ parentMessageId: "me", created_at: LATER(1), rawEvents: [text("Two")] },
  }),
  message("me2", "user", "Hello again", { created_at: LATER(2) }),
  message("a3", "ai", "Three", {
    ...{ parentMessageId: "me2", created_at: LATER(3), rawEvents: [text("Three")] },
  }),
];
const branched = async () => {
  platform.answers["/conversations/u1/c1"] = () => ({ ...summary("c1"), messages: BRANCHES });
  await work().load();
  await work().open("c1");
};
const line = () =>
  work().conversations.c1.messages.map(({ id, versions }) => [
    id,
    versions && `${versions.at + 1}/${versions.ids.length}`,
  ]);

it("goes between the versions of a message, each with what followed it", async () => {
  await branched();
  expect(line()).toEqual([
    ["me2", "2/2"],
    ["a3", undefined],
  ]);
  work().turn("c1", "me");
  expect(line()).toEqual([
    ["me", "1/2"],
    ["a2", "2/2"],
  ]);
  work().turn("c1", "a1");
  expect(words("c1")).toBe("One");
  // Brought again, it stays on the version that was being read.
  await work().open("c1");
  expect(words("c1")).toBe("One");
});

it("says a message differently in its own place, with its files", async () => {
  await branched();
  work().edit("c1", "me2", "Hello once more");
  expect(work().conversations.c1.messages).toMatchObject([
    { text: "Hello once more", sending: true },
  ]);
  await wait();
  const { body } = starts()[0];
  expect(body).toMatchObject({
    ...{ mode: "edit", conversationId: "c1", targetMessageId: "me2", keepAttachmentIds: [] },
    message: { content: "Hello once more", attachments: [] },
  });
  expect(body).not.toHaveProperty("parentMessageId");
});

it("answers again, and brings the old answer back when it could not", async () => {
  await branched();
  platform.answers["/inference/runs/u1/start"] = () => 429;
  const refused = work().retry("c1", "a3");
  expect(work().conversations.c1.messages.at(-1)).toMatchObject({ running: true });
  expect(await refused).toBe("limit");
  expect(words("c1")).toBe("Three");
  platform.answers["/inference/runs/u1/start"] = () => STARTED;
  expect(await work().retry("c1", "a3")).toBeNull();
  expect(starts()[1].body).toMatchObject({
    ...{ mode: "retry", conversationId: "c1", targetMessageId: "a3", messagePath: ["me2"] },
  });
});

it("keeps the name and the pin only if the platform does", async () => {
  await work().load();
  const row = () => work().recent.find(({ id }) => id === "c1");
  platform.answers["/conversations/u1/c1/title"] = () => summary("c1", { title: "Trip" });
  expect(await rename("c1", "Trip")).toBeUndefined();
  expect(row()?.title).toBe("Trip");
  platform.answers["/conversations/u1/c1/pin"] = () => 409;
  const late = pin("c1", true);
  expect(row()?.pinned).toBe(true);
  expect(await late).toBeTruthy();
  expect(row()).toMatchObject({ title: "Trip", pinned: false });
});

it("says which ones are unread as the platform does, and not of the one in front", async () => {
  const unread = () => work().recent.filter((row) => row.unread);
  platform.answers["/conversations/u1"] = () => ({
    items: [summary("c1"), summary("c2", { isUnread: true })],
  });
  await work().load();
  expect(unread().map(({ id }) => id)).toEqual(["c2"]);
  work().read("c2");
  expect(unread()).toEqual([]);
  await work().open("c1");
  work().face("c1");
  work().send("c1", "Hello");
  await wait();
  live[0].say("terminal", END);
  await wait();
  expect(work().recent[0]).toMatchObject({ id: "c1", running: false, unread: false });
});

it("marks one unread and read again, and takes it back when the platform refuses", async () => {
  await work().load();
  const row = () => work().recent.find(({ id }) => id === "c1");
  platform.answers["/conversations/u1/c1/unread"] = () => summary("c1", { isUnread: true });
  expect(await markUnread("c1", true)).toBeUndefined();
  expect(platform.calls.at(-1)).toMatchObject({ method: "PATCH" });
  expect(row()?.unread).toBe(true);
  platform.answers["/conversations/u1/c1/read"] = () => 500;
  const late = markUnread("c1", false);
  expect(row()?.unread).toBe(false);
  expect(await late).toBeTruthy();
  expect(row()?.unread).toBe(true);
});

it("lets a conversation go only when the platform has", async () => {
  await work().load();
  await work().open("c1");
  platform.offline = true;
  expect(await remove("c1")).toBe("offline");
  expect(work().conversations.c1).toBeDefined();
  platform.offline = false;
  await remove("c1");
  expect(platform.calls.at(-1)).toMatchObject({ path: "/conversations/u1/c1", method: "DELETE" });
  expect(work().conversations.c1).toBeUndefined();
  expect(work().recent.some(({ id }) => id === "c1")).toBe(false);
});

it("shares a conversation up to its last answer, or up to the one chosen", async () => {
  await branched();
  platform.answers["/conversations/u1/c1/share"] = () => ({
    ...{ shareUrl: "/share/abc", expiresAt: "2027-01-22T10:00:00" },
  });
  const { done } = await share("c1");
  expect(done?.url).toMatch(/^https?:\/\/[^/]+\/share\/abc$/);
  expect(done?.until?.toISOString()).toBe("2027-01-22T10:00:00.000Z");
  await share("c1", "a2");
  const asked = platform.calls.filter(({ path }) => path.endsWith("/share"));
  expect(asked.map(({ body }) => body)).toEqual([
    { messageId: "a3", mode: "branch" },
    { messageId: "a2", mode: "branch" },
  ]);
});

it("remembers what the person thought of an answer", async () => {
  await branched();
  platform.answers["/messages/u1/c1/a3/like"] = () => ({ ...BRANCHES[4], liked: true });
  expect(await rate("c1", "a3", true)).toBeUndefined();
  expect(work().conversations.c1.messages.at(-1)).toMatchObject({ liked: true });
});

describe("work in the background", () => {
  const task = (status: string, more = {}) => ({
    ...{ task_id: "t1", conversation_id: "c2", root_run_id: "ai", name: "web_researcher", status },
    ...{ depth: 1, description: "Look it up", started_at: NOW, ...more },
  });
  const RESUME_TASK = "/tasks/u1/t1/resume";
  const add = (status = "waiting") => {
    Object.assign(platform.answers, {
      "/tasks/u1/active-conversations": () => ({ conversationIds: ["c2"] }),
      "/conversations/u1/c2/tasks": () => [task(status)],
      "/tasks/u1/t1/events": () => {
        live.push(new LiveAnswer());
        return live.at(-1);
      },
      [RESUME_TASK]: () => task("running"),
      "/tasks/u1/t1/cancel": () => task("cancelled"),
    });
  };

  it("finds what a task waits for in another conversation, and answers the task itself", async () => {
    add();
    await work().load();
    await wait();
    live[0].say("event", { type: "event", seq: "1-0", event: pause("i1", WRITE) }, "1-0");
    await wait();
    const [item] = work().waiting;
    expect(item).toMatchObject({ conversationId: "c2", runId: "t1", task: "web_researcher" });

    expect(await work().decide(item.id, ["approve"])).toBe(true);
    expect(platform.calls.find(({ path }) => path === RESUME_TASK)?.body).toMatchObject({
      ...{ interruptId: "i1", threadId: "thread", decision: "approve" },
    });
    expect(work().waiting).toEqual([]);
  });

  it("stops a task, and says when it could not", async () => {
    add("running");
    await work().load();
    await wait();
    platform.offline = true;
    expect(await stopTask("c2", "t1")).toBe(false);
    expect(useTasks.getState().trees.c2.stopRequestedAt).toEqual({});
    platform.offline = false;
    expect(await stopTask("c2", "t1")).toBe(true);
    expect(useTasks.getState().trees.c2.tasks.t1.status).toBe("cancelled");
  });
});

it("keeps how freely the agent works only if the platform does", async () => {
  const here = "/conversations/u1/c1/approval-mode";
  const next = "/preferences/u1/approval-mode";
  platform.answers[next] = () => ({ mode: "always_ask" });
  await work().load();
  await wait();
  expect(work().mode).toBe("always_ask");
  await work().open("c1");
  expect(await work().allow("autopilot", "c1")).toBe(false);
  expect([work().mode, work().conversations.c1.mode]).toEqual(["always_ask", undefined]);

  platform.answers[here] = () => ({ mode: "autopilot" });
  expect(await work().allow("autopilot", "c1")).toBe(true);
  expect(platform.calls.at(-1)).toMatchObject({ path: here, method: "PUT" });
  expect(work().conversations.c1.mode).toBe("autopilot");
});

const lists = () => platform.calls.filter(({ path }) => path === "/conversations/u1");
const agents = () => platform.calls.filter(({ path }) => path === "/catalog/agents");

it("does not ask for young lists again, and for the agents only now and then", async () => {
  platform.answers["/preferences/u1/approval-mode"] = () => ({ mode: "always_ask" });
  await work().load();
  await wait();
  await work().load();
  expect([lists().length, agents().length]).toEqual([1, 1]);
  await wait(16_000);
  await work().load();
  expect([lists().length, agents().length]).toEqual([2, 1]);
  await wait(6 * 60_000);
  await work().load();
  expect([lists().length, agents().length]).toEqual([3, 2]);
  // Somebody else signs in: nothing of it counts.
  work().forget();
  await work().load();
  expect([lists().length, agents().length]).toEqual([4, 3]);
});

it("asks again at once when the lists did not come", async () => {
  platform.offline = true;
  await work().load();
  platform.offline = false;
  await work().load();
  expect(work().state).toBe("ready");
});

it("keeps the older conversations when the first ones are asked for again", async () => {
  const row = (at: number) =>
    summary(`n${at}`, { updated_at: new Date(Date.UTC(2026, 0, 1) - at * 60_000).toISOString() });
  const all = Array.from({ length: 70 }, (_, at) => row(at));
  let gone = "";
  platform.answers["/conversations/u1/pinned"] = () => ({ items: [] });
  platform.answers["/conversations/u1"] = ({ query }) => {
    const left = all.filter(({ id }) => id !== gone);
    return { items: query.includes("page=2") ? left.slice(50) : left.slice(0, 50) };
  };
  await work().load();
  await work().loadMore();
  expect(work().recent).toHaveLength(70);
  const [first] = work().recent;
  gone = "n3";
  await wait(16_000);
  await work().load();
  const ids = work().recent.map(({ id }) => id);
  expect(ids).toEqual(all.map(({ id }) => id).filter((id) => id !== gone));
  expect(work().more).toBe(false);
  // A row that says the same is the same one.
  expect(work().recent[0]).toBe(first);
});

it("keeps what did not change as it is when a conversation is asked for again", async () => {
  await branched();
  const before = work().conversations.c1.messages;
  const changed = BRANCHES.map((item) =>
    item.id === "a3" ? { ...item, liked: true, updated_at: LATER(9) } : item,
  );
  platform.answers["/conversations/u1/c1"] = () => ({ ...summary("c1"), messages: changed });
  await work().open("c1");
  const after = work().conversations.c1.messages;
  expect(after[0]).toBe(before[0]);
  expect(after[1]).not.toBe(before[1]);
  expect(after[1]).toMatchObject({ id: "a3", liked: true });

  // A picture that joins a message does not move its time.
  const picture = { id: "p", name: "p.png", mime: "image/png", blobId: "b" };
  platform.answers["/conversations/u1/c1"] = () => ({
    ...summary("c1"),
    messages: changed.map((item) =>
      item.id === "me2" ? { ...item, attachments: [picture] } : item,
    ),
  });
  await work().open("c1");
  expect(work().conversations.c1.messages[0]).toMatchObject({ files: [{ id: "p" }] });
  expect(work().conversations.c1.messages[1]).toBe(after[1]);
});

it("keeps the last conversations only, and every one that still needs the person or the phone", async () => {
  const ids = ["live", "unsent", "asks", "task", "old", "k1", "k2", "k3", "k4", "k5"];
  for (const id of ids)
    platform.answers[`/conversations/u1/${id}`] = () => ({
      ...summary(id),
      messages: [ME, WRITTEN],
      activeRunId: id === "live" ? "ai" : undefined,
    });
  platform.answers["/conversations/u1/task/tasks"] = () => [
    { task_id: "t", conversation_id: "task", root_run_id: "ai", name: "n", status: "running" },
  ];
  await work().load();
  const visit = async (id: string) => {
    await work().open(id);
    const leave = work().face(id);
    await wait();
    leave();
    await wait();
  };
  await visit("live");
  await visit("unsent");
  platform.answers["/inference/runs/u1/start"] = () => 429;
  work().send("unsent", "Not gone yet");
  await visit("asks");
  useWorkspace.setState({
    waiting: [
      {
        ...{ kind: "approval", id: "w", conversationId: "asks", runId: "r", content: null },
        ...{ interruptId: "i", threadId: "t", task: "n" },
      },
    ],
  });
  await visit("task");
  await visit("old");
  for (const id of ["k1", "k2", "k3", "k4", "k5"]) await visit(id);
  expect(Object.keys(work().conversations).sort()).toEqual(ids.filter((id) => id !== "old").sort());
  // Opened again, it is asked for like any other.
  await work().open("old");
  expect(work().conversations.old.state).toBe("ready");
});
