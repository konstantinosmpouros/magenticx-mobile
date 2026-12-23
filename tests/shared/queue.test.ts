/** What is written while an answer runs: it waits on the platform, can be taken back, and is sent after it. */
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { takeBack, useQueue, useWorkspace } from "@/shared/workspace";

import { answer, LiveAnswer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("@/shared/workspace/readFile", () => ({ readBase64: async () => "aGk=" }));

const NOW = "2026-12-22T10:00:00Z";
const AGENT = { id: "a1", name: "Omni", description: "Anything", icon: "bot", isActive: true };
const SUMMARY = {
  ...{ id: "c1", title: "Bills", agent: AGENT, isPrivate: false, created_at: NOW, updated_at: NOW },
};
const message = (id: string, sender: string, content: string, more = {}) => ({
  ...{ id, sender, content, created_at: NOW, updated_at: NOW, attachments: [], rawEvents: [] },
  ...more,
});
const ME = message("me", "user", "Hello");
const WRITING = message("ai", "ai", "", { parentMessageId: "me", streamingStatus: "running" });
const run = (id: string) => ({
  ...{ id, userId: "u1", conversationId: "c1", assistantMessageId: id, status: "running" },
  ...{ parentMessageId: "me", startedAt: NOW, updatedAt: NOW, messagePath: [], rawEvents: [] },
});
const held = (id: string, content: string, command?: string) => ({
  ...{ id, content, agent_id: "a1", queued_at: NOW },
  command: command ? { name: command } : null,
});
const START = "/inference/runs/u1/start";

const work = () => useWorkspace.getState();
const wait = (ms = 20) => jest.advanceTimersByTimeAsync(ms);
const queue = () => useQueue.getState().queues.c1 ?? [];
const said = () =>
  work().conversations.c1.messages.flatMap((item) => (item.role === "user" ? [item.text] : []));
const starts = () => platform.calls.filter(({ path }) => path === START);

let channel: LiveAnswer;
let leave: () => void;

beforeEach(async () => {
  jest.useFakeTimers();
  platform.reset({
    "/catalog/agents": () => [AGENT],
    "/conversations/u1/pinned": () => ({ items: [] }),
    "/conversations/u1": () => ({ items: [SUMMARY] }),
    "/conversations/u1/c1": () => ({ ...SUMMARY, messages: [ME, WRITING], activeRunId: "ai" }),
    "/conversations/u1/c1/tasks": () => [],
    "/conversations/u1/c1/events": () => (channel = new LiveAnswer()),
    "/inference/runs/u1": () => [],
    "/inference/runs/u1/ai/events": () => new LiveAnswer(),
    "/inference/runs/u1/ai2/events": () => new LiveAnswer(),
    [START]: () => ({ queued: true, queued_messages: [held("q1", "And the water?")] }),
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  work().forget();
  await work().load();
  await work().open("c1");
  leave = work().face("c1");
  await wait();
});
afterEach(() => {
  leave();
  work().forget();
  jest.useRealTimers();
});

it("lets words wait for the answer that is being written", async () => {
  expect(work().send("c1", "And the water?")).toBe(true);
  expect(queue()).toMatchObject([{ text: "And the water?", sending: true }]);
  await wait();
  expect(starts()[0].body).toMatchObject({
    ...{ mode: "send", queue_if_busy: true, conversationId: "c1", parentMessageId: "ai" },
    message: { content: "And the water?" },
  });
  expect(queue()).toEqual([{ id: "q1", text: "And the water?", command: undefined }]);
  // Nobody has answered it yet, so it is not a message of the conversation.
  expect(said()).toEqual(["Hello"]);
});

it("believes the channel when it already said that the agent has read them", async () => {
  platform.answers[START] = () => {
    channel.say("message", { type: "queue", queued_messages: [held("q1", "Now")] });
    channel.say("message", { type: "queue", queued_messages: [] });
    return new Promise((done) =>
      setTimeout(() => done({ queued: true, queued_messages: [held("q1", "Now")] }), 100),
    );
  };
  work().send("c1", "Now");
  await wait(200);
  expect(queue()).toEqual([]);
});

it("shows what waits from another device, without what is on its way twice", async () => {
  platform.answers[START] = () => new Promise(() => undefined);
  work().send("c1", "Mine");
  channel.say("message", { type: "queue", queued_messages: [held("q0", "Theirs", "explain")] });
  await wait();
  expect(queue().map(({ text }) => text)).toEqual(["Theirs", "Mine"]);
  expect(queue()[0].command).toBe("explain");
  channel.say("message", {
    ...{ type: "queue", queued_messages: [held("q0", "Theirs"), held("q1", "Mine")] },
  });
  await wait();
  expect(queue().map(({ id }) => id)).toEqual(["q0", "q1"]);
});

it("takes words back, and says when it is too late", async () => {
  work().send("c1", "And the water?");
  await wait();
  const path = "/conversations/u1/c1/queued-messages/q1";
  platform.answers[path] = () => 500;
  await expect(takeBack("c1", "q1")).rejects.toThrow();
  expect(queue()).toHaveLength(1);

  platform.answers[path] = () => ({});
  expect(await takeBack("c1", "q1")).toMatchObject({ text: "And the water?" });
  expect(platform.calls.at(-1)).toMatchObject({ method: "DELETE", path });
  expect(queue()).toEqual([]);

  channel.say("message", { type: "queue", queued_messages: [held("q2", "Late")] });
  await wait();
  expect(await takeBack("c1", "q2")).toBeNull();
});

it("keeps the words when they did not get there, to be sent again", async () => {
  platform.offline = true;
  work().send("c1", "And the water?");
  await wait();
  expect(queue()).toMatchObject([{ text: "And the water?", problem: "offline" }]);
  platform.offline = false;
  work().resend("c1", queue()[0].id);
  await wait();
  expect(queue()).toEqual([{ id: "q1", text: "And the water?", command: undefined }]);
});

it("joins the answer to what waited", async () => {
  work().send("c1", "And the water?");
  await wait();
  const done = { ...WRITING, content: "Hi", streamingStatus: "completed" };
  const next = message("me2", "user", "And the water?", { parentMessageId: "ai" });
  const second = message("ai2", "ai", "", { parentMessageId: "me2", streamingStatus: "running" });
  platform.answers["/conversations/u1/c1"] = () => ({
    ...{ ...SUMMARY, activeRunId: "ai2" },
    messages: [ME, done, next, second],
  });
  channel.say("message", { type: "queue", queued_messages: [] });
  channel.say("message", { type: "run_started", run: run("ai2"), from_queue: true });
  await wait(300);
  expect(queue()).toEqual([]);
  expect(said()).toEqual(["Hello", "And the water?"]);
  expect(work().conversations.c1.messages.at(-1)).toMatchObject({ id: "ai2", running: true });
});

it("waits also when only the platform knew of the running answer", async () => {
  platform.answers["/conversations/u1/c1"] = () => ({
    ...{ ...SUMMARY, activeRunId: null },
    messages: [ME, { ...WRITING, content: "Hi", streamingStatus: "completed" }],
  });
  await work().open("c1");
  work().send("c1", "And the water?");
  expect(said()).toEqual(["Hello", "And the water?"]);
  await wait();
  expect(said()).toEqual(["Hello"]);
  expect(queue()).toMatchObject([{ id: "q1" }]);
});

it("does not send two messages at once", async () => {
  platform.answers[START] = () => new Promise(() => undefined);
  const id = work().begin("First");
  expect(work().send(id, "Second")).toBe(false);
  await wait();
  expect(starts()).toHaveLength(1);
});
