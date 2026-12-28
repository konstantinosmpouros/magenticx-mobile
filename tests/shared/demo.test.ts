/** A look around without an account: ready questions get an answer, and nothing ever leaves the phone. */
import { changeLanguage } from "i18next";

import { askOf, needsAccount, startDemo, STORIES } from "@/shared/demo";
import { catalogues, LANGUAGES, startI18n } from "@/shared/i18n";
import { sayWasSeen } from "@/shared/push/platform";
import { authorized, SessionAnswerSchema, useSession } from "@/shared/session";
import { usePanels } from "@/shared/ui/panels";
import { useVoice } from "@/shared/voice";
import { markUnread, pin, remove, useWorkspace, type AgentMessage } from "@/shared/workspace";

import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
let mockSpoken: { text: string; onDone: () => void } | null = null;
const mockStop = jest.fn(async () => undefined);
jest.mock("expo-speech", () => ({
  speak: (text: string, { onDone }: { onDone: () => void }) => (mockSpoken = { text, onDone }),
  stop: () => mockStop(),
}));

const work = () => useWorkspace.getState();
const wait = (ms = 20) => jest.advanceTimersByTimeAsync(ms);
/** A new conversation gets its lasting name once it is saved. */
const answers = (id: string) =>
  work().conversations[work().renamed[id] ?? id].messages.filter(
    (message): message is AgentMessage => message.role === "assistant",
  );
const words = (id: string) =>
  answers(id)
    .flatMap(({ timeline }) => timeline.blocks)
    .map((block) => (block.kind === "content" ? block.text : ""))
    .join("");
const kinds = (id: string) =>
  answers(id).flatMap(({ timeline }) => timeline.blocks.map((b) => b.kind));

beforeEach(async () => {
  jest.useFakeTimers();
  startI18n();
  platform.reset({});
  usePanels.getState().closeAll();
  startDemo();
  await work().load();
  await wait();
});
afterEach(async () => {
  // Whatever was done, the platform was never asked.
  expect(platform.calls).toEqual([]);
  await useSession.getState().leave();
  work().forget();
  await wait();
  jest.useRealTimers();
});

it("lets a guest in with one agent and nothing else", () => {
  expect(useSession.getState()).toMatchObject({ status: "signedIn", guest: true, provider: null });
  expect(work().agents.map(({ name }) => name)).toEqual(["Omni"]);
  expect(work().recent).toEqual([]);
});

it("answers a ready question piece by piece, with a chart", async () => {
  const id = work().begin(askOf("bill"));
  await wait(4000);
  const some = words(id).length;
  expect(some).toBeGreaterThan(0);
  await wait(20_000);
  expect(words(id).length).toBeGreaterThan(some);
  expect(answers(id)[0].running).toBe(false);
  expect(kinds(id)).toContain("chart");
  expect(work().recent.map(({ title }) => title)).toEqual(["High electricity bill"]);
});

it.each([
  ["approve", "nothing is really sent"],
  ["reject", "I did not send it"],
] as const)("waits for a yes or a no before the email: %s", async (decision, said) => {
  const id = work().begin(askOf("email"));
  await wait(10_000);
  expect(answers(id)[0].running).toBe(true);
  const [item] = work().waiting;
  expect(item).toMatchObject({ kind: "approval" });
  expect(await work().decide(item.id, [decision])).toBe(true);
  await wait(10_000);
  expect(work().waiting).toEqual([]);
  expect(words(id)).toContain(said);
  expect(answers(id)[0].running).toBe(false);
});

it("stops an answer where it is", async () => {
  const id = work().begin(askOf("trip"));
  await wait(3000);
  work().stop(work().renamed[id]);
  await wait(500);
  const said = words(id);
  await wait(10_000);
  expect(words(id)).toBe(said);
  expect(answers(id)[0].running).toBe(false);
});

it("keeps a conversation in the list, pins it and deletes it", async () => {
  work().begin(askOf("trip"));
  await wait(30_000);
  await pin(work().recent[0].id, true);
  expect(work().recent[0].pinned).toBe(true);
  await remove(work().recent[0].id);
  expect(work().recent).toEqual([]);
});

it("has an answer unread until it is seen, or marked", async () => {
  work().begin(askOf("trip"));
  await wait(30_000);
  const unread = async () => {
    await work().reload();
    return work().recent[0].unread;
  };
  expect(await unread()).toBe(true);
  await sayWasSeen("guest", work().recent[0].id);
  expect(await unread()).toBe(false);
  await markUnread(work().recent[0].id, true);
  expect(await unread()).toBe(true);
  expect(usePanels.getState().sheet).toBeNull();
});

it("asks for an account for anything else", async () => {
  expect(needsAccount()).toBe(true);
  expect(usePanels.getState().sheet).toBe("account");
  usePanels.getState().closeAll();
  work().begin("Something of my own");
  await wait(500);
  expect(usePanels.getState().sheet).toBe("account");
  await expect(authorized("/api/v1/profiles/guest")).rejects.toMatchObject({ status: 404 });
});

it("says what a call is, and listens to nobody", async () => {
  const done = useVoice.getState().enter();
  await wait();
  expect(mockSpoken?.text).toContain("I am Omni");
  // It says that the microphone is off, and the button says the same.
  expect(useVoice.getState()).toMatchObject({ phase: "speaking", muted: true });
  mockSpoken?.onDone();
  expect(useVoice.getState()).toMatchObject({ phase: "listening", muted: true });
  useVoice.getState().toggleMute();
  expect(useVoice.getState().muted).toBe(true);
  expect(usePanels.getState().sheet).toBe("account");
  done?.();
  useVoice.getState().release();
});

it("is over the moment somebody signs in", async () => {
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("one")), "Microsoft");
  useSession.getState().open();
  await wait();
  expect(useSession.getState()).toMatchObject({ guest: false, user: { id: "u1" } });
  // From here on it is the platform again.
  await authorized("/api/v1/anything").catch(() => undefined);
  expect(platform.calls.at(-1)?.path).toBe("/anything");
  platform.calls = [];
});

it("knows its questions in every language, each its own", async () => {
  for (const { id } of LANGUAGES) {
    await changeLanguage(id);
    expect(new Set(STORIES.map((story) => askOf(story))).size).toBe(STORIES.length);
    expect(askOf("bill")).toBe(catalogues[id].demo.bill.ask);
  }
  await changeLanguage("en");
});
