/** The list of conversations follows what happens on the person's other devices, at once. */
import { renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";

import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useTasks, useWorkspace, useWorkspaceSync } from "@/shared/workspace";

import { answer, LiveAnswer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("@/shared/workspace/readFile", () => ({ readBase64: async () => "aGk=" }));

const AGENT = { id: "a1", name: "Omni", description: "Anything", icon: "bot", isActive: true };
const at = (hour: number) => `2026-12-22T${String(hour).padStart(2, "0")}:00:00Z`;
const summary = (id: string, hour: number, more = {}) => ({
  ...{ id, title: id, agent: AGENT, isPrivate: false, created_at: at(1), updated_at: at(hour) },
  ...more,
});
const CHAT = "/conversations/u1/c1";
const LIST = "/conversations/u1";
const RUNS = "/inference/runs/u1";

const work = () => useWorkspace.getState();
const wait = (ms = 20) => jest.advanceTimersByTimeAsync(ms);
const ids = () => work().recent.map(({ id }) => id);
const row = (id: string) => work().recent.find((item) => item.id === id);
const asked = (path: string) => platform.calls.filter((call) => call.path === path).length;

let list: LiveAnswer;
let channel: LiveAnswer;
const now = async (line: LiveAnswer, conversation: object, waiting = false) => {
  line.say("message", { type: "conversation", conversation, waiting });
  await wait();
};

beforeEach(async () => {
  jest.useFakeTimers();
  AppState.currentState = "active";
  platform.reset({
    "/catalog/agents": () => [AGENT],
    "/conversations/u1/pinned": () => ({ items: [] }),
    [LIST]: () => ({ items: [summary("c1", 9), summary("c2", 8), summary("c3", 7)] }),
    "/conversations/u1/sidebar/events": () => (list = new LiveAnswer()),
    [CHAT]: () => summary("c1", 9, { messages: [] }),
    [`${CHAT}/tasks`]: () => [],
    [`${CHAT}/events`]: () => (channel = new LiveAnswer()),
    [RUNS]: () => [],
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  work().forget();
  await renderHook(() => useWorkspaceSync());
  await wait();
  expect(ids()).toEqual(["c1", "c2", "c3"]);
});
afterEach(() => {
  work().forget();
  jest.useRealTimers();
});

it("brings up a conversation that starts elsewhere, and says when it ended", async () => {
  await now(list, summary("c3", 10, { isStreaming: true, activeRunId: "r3" }));
  expect(ids()).toEqual(["c3", "c1", "c2"]);
  expect(row("c3")).toMatchObject({ running: true });
  await now(list, summary("c3", 11, { isUnread: true }));
  expect(row("c3")).toMatchObject({ running: false, unread: true });
});

it("shows a new one, and one under another with the other beside it", async () => {
  await now(list, summary("c4", 10));
  expect(ids()).toEqual(["c4", "c1", "c2", "c3"]);
  await now(list, summary("n1", 11, { nestedParentId: "c3" }));
  expect(ids().slice(0, 2).sort()).toEqual(["c3", "n1"]);
});

it("takes out what was put away or deleted elsewhere, with those under it", async () => {
  await now(list, summary("n1", 10, { nestedParentId: "c2" }));
  await now(list, summary("c3", 7, { isArchived: true }));
  expect(ids()).not.toContain("c3");
  list.say("message", { type: "conversation_removed", conversation_id: "c2" });
  await wait();
  expect(ids()).toEqual(["c1"]);
});

it("listens to an answer that waits, to show what it asks", async () => {
  const listening = jest.fn(() => new LiveAnswer());
  platform.answers[`${RUNS}/r2/events`] = listening;
  await now(list, summary("c2", 10, { isStreaming: true, activeRunId: "r2" }));
  expect(listening).not.toHaveBeenCalled();
  await now(list, summary("c2", 10, { isStreaming: true, activeRunId: "r2" }), true);
  expect(listening).toHaveBeenCalledTimes(1);
  // A new name says nothing of what it waits for: it is listened to as before.
  const row2 = summary("c2", 10, { title: "Rome", isStreaming: true, activeRunId: "r2" });
  list.say("message", { type: "conversation", conversation: row2, waiting: null });
  await wait();
  expect(row("c2")).toMatchObject({ title: "Rome", running: true });
  expect(listening).toHaveBeenCalledTimes(1);
});

it("has one line for the list: its own, or that of the conversation in front", async () => {
  const leave = work().face("c1");
  await wait();
  expect(list.ended).toBe(true);
  await now(channel, summary("c2", 10, { isStreaming: true, activeRunId: "r2" }));
  expect(ids()).toEqual(["c2", "c1", "c3"]);
  const before = asked("/conversations/u1/sidebar/events");
  leave();
  await wait();
  expect(asked("/conversations/u1/sidebar/events")).toBe(before + 1);
  expect(list.ended).toBe(false);
});

it("reads the list again when the line opens after a break", async () => {
  platform.answers[LIST] = () => ({ items: [summary("c5", 12), summary("c1", 9)] });
  list.drop();
  await wait(1000);
  expect(ids()).toEqual(["c5", "c1"]);
});

it("keeps what the line told while the list was being read", async () => {
  let arrive: (items: unknown) => void = () => undefined;
  platform.answers[LIST] = () => new Promise((done) => (arrive = done));
  void work().reload();
  await wait();
  await now(list, summary("c2", 10, { isStreaming: true }));
  arrive({ items: [summary("c1", 9), summary("c2", 8), summary("c3", 7)] });
  await wait();
  expect(ids()).toEqual(["c2", "c1", "c3"]);
  expect(row("c2")).toMatchObject({ running: true });
});

it("does not call the conversation on the screen unread, and says when it is no more", async () => {
  await work().open("c1");
  const leave = work().face("c1");
  await wait();
  await now(channel, summary("c1", 10, { title: "Bills", isUnread: true }));
  expect(row("c1")).toMatchObject({ title: "Bills", unread: false });
  expect(work().conversations.c1.title).toBe("Bills");
  channel.say("message", { type: "conversation_removed", conversation_id: "c1" });
  await wait();
  expect(work().conversations.c1.state).toBe("missing");
  leave();
});

it("hears what a sub-agent does now, next to what else the line tells", async () => {
  const leave = work().face("c1");
  await wait();
  const does = async (activity: object) => {
    channel.say("message", { type: "task_activity", task_id: "t1", activity });
    await wait();
    return useTasks.getState().trees.c1.activity.t1;
  };
  const search = { kind: "tool", name: "web_search", args: { query: "Rome" } };
  expect(await does(search)).toEqual(search);
  expect(await does({ kind: "writing" })).toEqual({ kind: "writing" });
  leave();
});
