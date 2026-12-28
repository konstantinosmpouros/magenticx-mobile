/** Private and archived conversations, reports, how long an agent thinks, connectors, and how full a conversation is. */
import { usePreferences } from "@/shared/preferences";
import { connectorsOf, switchConnector } from "@/shared/servers";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import {
  archive,
  archivedIn,
  archivedMonths,
  canUndo,
  compact,
  contextOf,
  keepPrivate,
  notNow,
  report,
  unarchive,
  undoCompact,
  useWorkspace,
} from "@/shared/workspace";

import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);

const NOW = "2026-12-22T10:00:00Z";
const AGENT = { id: "a1", name: "Omni", description: "", icon: "bot", isActive: true };
const summary = (id: string, more = {}) => ({
  ...{ id, title: `Title ${id}`, agent: AGENT, isPrivate: false, created_at: NOW, updated_at: NOW },
  ...more,
});
const message = (id: string, sender: string, parentMessageId?: string, more = {}) => ({
  ...{ id, sender, content: id, created_at: NOW, updated_at: NOW, attachments: [], rawEvents: [] },
  ...{ parentMessageId, streamingStatus: sender === "ai" ? "completed" : undefined },
  ...more,
});
const FULL = {
  ...{ contextTokens: 40_000, contextWindow: 200_000, compactionPercent: 85 },
  contextBreakdown: [
    { part: "instructions", tokens: 10_000 },
    { part: "replies", tokens: 30_000 },
  ],
};
const TALK = [
  message("q1", "user"),
  message("r1", "ai", "q1"),
  message("q2", "user", "r1"),
  message("r2", "ai", "q2", FULL),
];
const COMPACTED = {
  ...{ trigger: "manual", tokensBefore: 40_000, tokensAfter: 12_000, freed: 28_000 },
  ...{ summarizedMessages: 2, keptMessages: 2, summary: "…", created_at: NOW },
};

const work = () => useWorkspace.getState();
const wait = (ms = 20) => jest.advanceTimersByTimeAsync(ms);
const asked = (path: string) => platform.calls.filter((call) => call.path === path);
const START = "/inference/runs/u1/start";
const started = (id: string, isPrivate: boolean) => {
  const run = {
    ...{ id: "ai", userId: "u1", conversationId: id, assistantMessageId: "ai" },
    ...{ status: "completed", parentMessageId: "me", startedAt: NOW, updatedAt: NOW },
    ...{ messagePath: [], rawEvents: [] },
  };
  const messages = [message("me", "user"), message("ai", "ai", "me")];
  return {
    detail: { ...summary(id, { isPrivate }), messages },
    summary: summary(id, { isPrivate }),
    ...{ run, message: messages[1] },
  };
};

beforeEach(async () => {
  jest.useFakeTimers();
  platform.reset({
    "/catalog/agents": () => [AGENT],
    "/conversations/u1/pinned": () => ({ items: [] }),
    "/conversations/u1": () => ({ items: [summary("c1"), summary("c2")] }),
    "/conversations/u1/c1": () => ({ ...summary("c1"), messages: TALK }),
    "/inference/runs/u1": () => [],
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  work().forget();
  usePreferences.setState({ efforts: {} });
  await work().load();
});
afterEach(() => {
  work().forget();
  jest.useRealTimers();
});

it("keeps a private conversation out of the list, until the person saves it", async () => {
  platform.answers[START] = () => started("p1", true);
  work().hide(true);
  const begun = work().begin("Between us");
  // For one conversation only.
  expect(work().hidden).toBe(false);
  await wait();
  expect(asked(START)[0].body).toMatchObject({ mode: "new", isPrivate: true });
  expect(work().renamed[begun]).toBe("p1");
  expect(work().conversations.p1).toMatchObject({ private: true });
  const inList = () => work().recent.some(({ id }) => id === "p1");
  expect(inList()).toBe(false);

  // Read again from the platform, it still has no place there.
  platform.answers["/conversations/u1/p1"] = () => started("p1", true).detail;
  await work().open("p1");
  await wait();
  expect(inList()).toBe(false);

  platform.answers["/conversations/u1/p1/visibility"] = () => summary("p1");
  expect(await keepPrivate("p1")).toBeUndefined();
  expect(work().conversations.p1.private).toBe(false);
  expect(inList()).toBe(true);
});

it("begins an ordinary conversation as one", async () => {
  platform.answers[START] = () => started("n1", false);
  work().begin("Hello");
  await wait();
  expect(asked(START)[0].body).toMatchObject({ isPrivate: false });
  expect(work().recent.some(({ id }) => id === "n1")).toBe(true);
});

it("puts a conversation away and brings it back", async () => {
  await work().open("c1");
  platform.answers["/conversations/u1/c1/archive"] = () => 500;
  expect(await archive("c1")).toBe("failed");
  expect(work().recent.map(({ id }) => id)).toContain("c1");

  platform.answers["/conversations/u1/c1/archive"] = () => summary("c1", { isArchived: true });
  expect(await archive("c1")).toBeUndefined();
  expect(work().recent.map(({ id }) => id)).toEqual(["c2"]);
  expect(work().conversations.c1.archived).toBe(true);

  platform.answers["/conversations/u1/archived"] = () => ({
    items: [summary("c1", { isArchived: true, archivedAt: NOW })],
  });
  const months = { total: 1, months: [{ month: "2026-12", count: 1 }] };
  platform.answers["/conversations/u1/archived/months"] = () => months;
  expect(await archivedMonths("Tit")).toEqual({ done: months });
  expect(asked("/conversations/u1/archived/months")[0].query).toBe("?q=Tit");
  expect(await archivedIn({ month: "2026-12", query: "", page: 1, size: 20 })).toEqual({
    done: [{ id: "c1", title: "Title c1", at: new Date(NOW) }],
  });
  expect(asked("/conversations/u1/archived")[0].query).toContain("month=2026-12");

  platform.answers["/conversations/u1/c1/unarchive"] = () => summary("c1");
  expect(await unarchive("c1")).toBeUndefined();
  expect(work().recent.map(({ id }) => id)).toContain("c1");
  expect(work().conversations.c1.archived).toBe(false);
});

it("reports an answer once", async () => {
  const path = "/conversations/u1/c1/report";
  platform.answers[path] = () => summary("c1", { isReported: true });
  expect(await report("c1", { reason: "Wrong", messageId: "r2" })).toBeUndefined();
  expect(asked(path)[0].body).toMatchObject({ reason: "Wrong", messageId: "r2" });
  expect(work().recent.find(({ id }) => id === "c1")?.reported).toBe(true);
});

it("sends how long to think only where the person chose it, and the model still can", async () => {
  const model = (effortLevels: string[]) => ({
    providers: [
      {
        ...{ id: "openai", name: "OpenAI" },
        models: [{ spec: "openai:x", name: "X", effortLevels, defaultEffort: "low" }],
      },
    ],
  });
  platform.answers["/providers/u1/models"] = () => model(["low", "high"]);
  platform.answers["/agents/u1/a1/model"] = () => ({
    slots: [{ slot: "main", label: "Main", spec: null, effectiveSpec: "openai:x" }],
    runnable: true,
  });
  platform.answers[START] = () => started("e1", false);
  const sent = () => (asked(START).at(-1)?.body as { message: { effort?: string } }).message.effort;

  work().begin("Hello");
  await wait();
  expect(sent()).toBeUndefined();

  usePreferences.setState({ efforts: { a1: "high" } });
  work().begin("Think");
  await wait();
  expect(platform.calls.map(({ path }) => path)).toContain("/providers/u1/models");
  expect(sent()).toBe("high");
  // Spoken words want a quick answer.
  work().begin("Aloud", [], { spoken: true });
  await wait();
  expect(sent()).toBe("none");

  usePreferences.setState({ efforts: { a1: "max" } });
  work().begin("More than it can");
  await wait();
  expect(sent()).toBeUndefined();
});

it("says how full a conversation is, and makes room when asked", async () => {
  await work().open("c1");
  const now = () => work().conversations.c1;
  const context = contextOf(now());
  expect(context).toMatchObject({ tokens: 40_000, percent: 20, compactionPercent: 85 });
  expect(context && notNow(now(), context)).toBeNull();
  expect(canUndo(now())).toBe(false);

  const place = "/conversations/u1/c1/compact";
  const compacted = { ...TALK[3], compaction: COMPACTED };
  platform.answers[place] = () => ({ status: "compacted", message: compacted });
  platform.answers[`${place}/undo`] = () => TALK[3];
  expect(await compact("c1")).toEqual({ done: true });
  expect(contextOf(now())).toMatchObject({ tokens: 12_000, percent: 6 });
  expect(now().messages.at(-1)).toMatchObject({ compacted: true });
  expect(canUndo(now())).toBe(true);

  expect(await undoCompact("c1")).toEqual({ done: true });
  expect(contextOf(now())).toMatchObject({ percent: 20 });
  expect(canUndo(now())).toBe(false);
});

it("says why a conversation cannot be compacted", async () => {
  platform.answers["/conversations/u1/c2"] = () => ({
    ...summary("c2"),
    messages: [message("q", "user"), message("r", "ai", "q", FULL)],
  });
  await work().open("c2");
  const now = work().conversations.c2;
  const context = contextOf(now)!;
  expect(notNow(now, context)).toBe("short");
  expect(notNow(now, { ...context, compactionPercent: undefined })).toBe("never");
  expect(await undoCompact("nobody")).toEqual({ problem: "failed" });
});

it("takes a connector's switch back when the platform refuses", async () => {
  platform.answers["/plugins/u1/mcp-servers/github"] = () => 500;
  expect(await switchConnector("github", false)).toBe(false);
  expect(asked("/plugins/u1/mcp-servers/github")[0]).toMatchObject({
    method: "PATCH",
    body: { enabled: false },
  });
});

it("counts everything that is set up as a connector, however it is let in", () => {
  const server = { health: "ok", oauth: null, secret: null, pendingToolChange: null };
  const list = {
    servers: [
      { ...server, id: "account", oauth: { state: "connected" } },
      { ...server, id: "key", secret: { state: "set" } },
      { ...server, id: "address", kind: "custom" },
      { ...server, id: "signed-out", oauth: { state: "needs_reconnect" } },
      { ...server, id: "no-key", secret: { state: "missing" } },
      { ...server, id: "changed", health: "changed" },
    ],
  };
  expect(connectorsOf(list as never).map(({ id }) => id)).toEqual(["account", "key", "address"]);
});
