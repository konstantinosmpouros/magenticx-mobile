/** One conversation open in two places: what is said on the web shows here, also when nobody was listening. */
import { renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";

import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useWorkspace, useWorkspaceSync } from "@/shared/workspace";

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
const text = (delta: string) => ({ type: "TEXT_MESSAGE_CHUNK", delta });
const written = (id: string, after: string, content: string) =>
  message(id, "ai", content, {
    ...{ parentMessageId: after, streamingStatus: "completed", rawEvents: [text(content)] },
  });
const BEFORE = [message("me", "user", "Hello"), written("ai", "me", "Hi")];
const ASKED = message("me2", "user", "From the web", { parentMessageId: "ai" });
const WRITING = message("ai2", "ai", "", { parentMessageId: "me2", streamingStatus: "running" });
const run = (id: string) => ({
  ...{ id, userId: "u1", conversationId: "c1", assistantMessageId: id, status: "running" },
  ...{ parentMessageId: "me2", startedAt: NOW, updatedAt: NOW, messagePath: [], rawEvents: [] },
});
const CHAT = "/conversations/u1/c1";
const RUNS = "/inference/runs/u1";

const work = () => useWorkspace.getState();
const wait = (ms = 20) => jest.advanceTimersByTimeAsync(ms);
const ids = () => work().conversations.c1.messages.map(({ id }) => id);
const reads = () => platform.calls.filter(({ path }) => path === CHAT).length;
/** The web has asked, and the answer is being written. */
const askElsewhere = () => {
  platform.answers[CHAT] = () => ({
    ...{ ...SUMMARY, activeRunId: "ai2", messages: [...BEFORE, ASKED, WRITING] },
  });
  platform.answers[RUNS] = () => [run("ai2")];
};
/** The web has asked, and the answer is there. */
const answerElsewhere = () => {
  platform.answers[CHAT] = () => ({
    ...{ ...SUMMARY, messages: [...BEFORE, ASKED, written("ai2", "me2", "Done")] },
  });
};

let channel: LiveAnswer;
let live: LiveAnswer;
let turn: (state: "active" | "background") => void;
let leave: () => void;

beforeEach(async () => {
  jest.useFakeTimers();
  const listeners = new Set<(state: never) => void>();
  AppState.currentState = "active";
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    listeners.add(listener as never);
    return { remove: () => void listeners.delete(listener as never) } as never;
  });
  turn = (state) => {
    AppState.currentState = state;
    listeners.forEach((listener) => listener(state as never));
  };
  platform.reset({
    "/catalog/agents": () => [AGENT],
    "/conversations/u1/pinned": () => ({ items: [] }),
    "/conversations/u1": () => ({ items: [SUMMARY] }),
    [CHAT]: () => ({ ...SUMMARY, messages: BEFORE }),
    [`${CHAT}/tasks`]: () => [],
    [`${CHAT}/events`]: () => (channel = new LiveAnswer()),
    [RUNS]: () => [],
    [`${RUNS}/ai2/events`]: () => (live = new LiveAnswer()),
    [`${RUNS}/ai3/events`]: () => new LiveAnswer(),
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  work().forget();
  await renderHook(() => useWorkspaceSync());
  await wait();
  await work().open("c1");
  leave = work().face("c1");
  await wait();
  expect(ids()).toEqual(["me", "ai"]);
});
afterEach(() => {
  leave();
  work().forget();
  jest.useRealTimers();
});

it("shows a message from the web and its answer as it is written", async () => {
  askElsewhere();
  channel.say("message", { type: "run_started", run: run("ai2"), from_queue: false });
  await wait(200);
  expect(ids()).toEqual(["me", "ai", "me2", "ai2"]);
  live.say("event", { type: "events", run: run("ai2"), events: [text("So")] }, "1");
  await wait(100);
  expect(work().conversations.c1.messages.at(-1)).toMatchObject({
    ...{ running: true, timeline: { blocks: [{ kind: "content", text: "So" }] } },
  });
});

it("goes to the version that another screen asked for", async () => {
  const said = message("me3", "user", "Hello, differently");
  const answering = message("ai3", "ai", "", {
    ...{ parentMessageId: "me3", streamingStatus: "running" },
  });
  platform.answers[CHAT] = () => ({
    ...{ ...SUMMARY, activeRunId: "ai3", messages: [...BEFORE, said, answering] },
  });
  channel.say("message", { type: "run_started", run: run("ai3"), from_queue: false });
  await wait(200);
  expect(ids()).toEqual(["me3", "ai3"]);
});

it("shows what was asked and answered while the app was away", async () => {
  turn("background");
  answerElsewhere();
  turn("active");
  await wait();
  expect(ids()).toEqual(["me", "ai", "me2", "ai2"]);
});

it("shows what was said while the line was down", async () => {
  channel.drop();
  answerElsewhere();
  await wait(600);
  expect(ids()).toEqual(["me", "ai", "me2", "ai2"]);
});

it("reads the conversation once for all that tells it to", async () => {
  const before = reads();
  // Longer than it takes to look for running answers, shorter than a silence that means a dead line.
  await wait(35_000);
  expect(reads()).toBe(before);
  turn("background");
  answerElsewhere();
  turn("active");
  await wait();
  expect(reads()).toBe(before + 1);
});

it("shows an answer it only finds by looking, whatever comes first", async () => {
  askElsewhere();
  await work().look();
  await wait();
  expect(ids()).toEqual(["me", "ai", "me2", "ai2"]);
  live.say("event", { type: "events", run: run("ai2"), events: [text("So")] }, "1");
  await wait(100);
  expect(work().conversations.c1.messages.at(-1)).toMatchObject({
    timeline: { blocks: [{ text: "So" }] },
  });
});

it("leaves the answer alone that this phone asked for", async () => {
  let arrive: (started: unknown) => void = () => undefined;
  platform.answers[`${RUNS}/start`] = () => new Promise((done) => (arrive = done));
  const before = reads();
  work().send("c1", "From here");
  await wait();
  channel.say("message", { type: "run_started", run: run("ai2"), from_queue: false });
  await wait(2000);
  const messages = [...BEFORE, { ...ASKED, content: "From here" }, WRITING];
  const summary = { ...SUMMARY, activeRunId: "ai2", isStreaming: true };
  arrive({ detail: { ...summary, messages }, summary, run: run("ai2"), message: WRITING });
  await wait(2000);
  expect(ids()).toEqual(["me", "ai", "me2", "ai2"]);
  expect(reads()).toBe(before);
});

it("does not ask in a circle for an answer it may not listen to", async () => {
  askElsewhere();
  platform.answers[`${RUNS}/ai2/events`] = () => {
    // A circle would never let the test end.
    if (platform.calls.length > 60) return new LiveAnswer();
    return 404;
  };
  const before = reads();
  channel.say("message", { type: "run_started", run: run("ai2"), from_queue: false });
  await wait(5000);
  expect(ids()).toEqual(["me", "ai", "me2", "ai2"]);
  expect(reads() - before).toBeLessThanOrEqual(2);
});

it("keeps waiting for another answer that was asked for here", async () => {
  platform.answers[`${RUNS}/start`] = () => new Promise(() => undefined);
  const before = reads();
  void work().retry("c1", "ai");
  channel.say("message", { type: "run_started", run: run("ai3"), from_queue: false });
  await wait(2000);
  expect(work().conversations.c1.messages.at(-1)).toMatchObject({ running: true });
  expect(reads()).toBe(before);
});

it("does not show the person's own message twice while it leaves", async () => {
  platform.answers[`${RUNS}/start`] = () => new Promise(() => undefined);
  work().send("c1", "From the web");
  askElsewhere();
  channel.say("message", { type: "run_started", run: run("ai2"), from_queue: false });
  await wait(1500);
  turn("active");
  await wait();
  const mine = work().conversations.c1.messages.filter(({ role }) => role === "user");
  expect(mine).toHaveLength(2);
});

describe("what an agent does with the conversations", () => {
  const tell = async (conversations: object[], started: object | null = null) => {
    channel.say("message", { type: "conversations", conversations, run: started });
    await wait();
  };
  const row = (id: string) => work().recent.find((item) => item.id === id);
  const ROME = { ...SUMMARY, id: "n1", title: "Rome", nestedParentId: "c1" };

  it("shows one it began at once, and follows its answer to the end", async () => {
    let rome = new LiveAnswer();
    platform.answers[`${RUNS}/r1/events`] = () => (rome = new LiveAnswer());
    const first = { ...run("r1"), conversationId: "n1" };
    await tell([ROME], first);
    expect(row("n1")).toMatchObject({ title: "Rome", parentId: "c1", running: true });
    rome.say("terminal", {
      ...{ type: "terminal", run: { ...first, status: "completed" } },
      summary: { ...ROME, isUnread: true },
    });
    await wait();
    expect(row("n1")).toMatchObject({ running: false, unread: true });
  });

  it("knows of one it began while the person was on another screen, to approve it", async () => {
    leave();
    platform.answers["/conversations/u1"] = () => ({ items: [{ ...SUMMARY, nested: [ROME] }] });
    leave = work().face("c1");
    await wait();
    expect(row("n1")).toMatchObject({ title: "Rome", running: false });
  });

  it("renames and pins, also the one on the screen, and does not forget what is running", async () => {
    await tell([ROME], { ...run("r1"), conversationId: "n1" });
    await tell([
      { ...SUMMARY, title: "Electricity", isPinned: true },
      { ...ROME, title: "Rome in July" },
    ]);
    expect(row("c1")).toMatchObject({ title: "Electricity", pinned: true });
    expect(work().conversations.c1.title).toBe("Electricity");
    expect(row("n1")).toMatchObject({ title: "Rome in July", running: true });
  });

  it("puts one away with those under it, and asks for one it does not know", async () => {
    await tell([ROME]);
    await tell([{ ...SUMMARY, isArchived: true }]);
    expect(work().recent).toEqual([]);
    const lists = () => platform.calls.filter(({ path }) => path === "/conversations/u1").length;
    const before = lists();
    await tell([{ ...SUMMARY, id: "c9" }]);
    expect(lists()).toBe(before + 1);
  });
});
