/** A spoken conversation: heard, sent as a message, read out, cut short, and closed behind the person. */
import { captionAt } from "@/shared/voice/caption";
import { loudness, wavOf } from "@/shared/voice/pcm";
import { useVoice } from "@/shared/voice/useVoice";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useWorkspace } from "@/shared/workspace";

import { answer, LiveAnswer, platform, Refusal } from "../platform";

type Listener = (value: unknown) => void;
/** The phone's microphone and speaker, in the test's hands. */
const mockPhone = {
  granted: true,
  asked: 0,
  open: false,
  buffer: (() => undefined) as Listener,
  status: (() => undefined) as Listener,
  playing: null as string | null,
  released: 0,
  dropped: [] as string[],
};
jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("expo-audio", () => ({
  getRecordingPermissionsAsync: async () => ({ granted: mockPhone.granted }),
  requestRecordingPermissionsAsync: async () => {
    mockPhone.asked += 1;
    return { granted: mockPhone.granted };
  },
  setAudioModeAsync: async () => undefined,
  AudioModule: {
    AudioStream: class {
      addListener(_: string, listener: Listener) {
        mockPhone.buffer = listener;
        return { remove: () => undefined };
      }
      start = async () => void (mockPhone.open = true);
      stop = () => void (mockPhone.open = false);
      release = () => undefined;
    },
  },
  createAudioPlayer: () => ({
    addListener: (_: string, listener: Listener) => void (mockPhone.status = listener),
    replace: ({ uri }: { uri: string }) => void (mockPhone.playing = uri),
    play: () => undefined,
    pause: () => void (mockPhone.playing = null),
    remove: () => undefined,
    release: () => void (mockPhone.released += 1),
  }),
}));
jest.mock("@/shared/voice/files", () => {
  let count = 0;
  return {
    writeSound: () => `sound-${(count += 1)}`,
    dropSound: (uri: string) => void mockPhone.dropped.push(uri),
  };
});

const NOW = "2026-12-22T10:00:00Z";
const AGENT = { id: "a1", name: "Omni", description: "Anything", icon: "bot", isActive: true };
const SUMMARY = {
  ...{ id: "c1", title: "Moon", agent: AGENT, isPrivate: false, created_at: NOW, updated_at: NOW },
};
const message = (id: string, sender: string, content: string, more = {}) => ({
  ...{ id, sender, content, created_at: NOW, updated_at: NOW, attachments: [], rawEvents: [] },
  ...more,
});
const run = (status: string) => ({
  ...{ id: "ai", userId: "u1", conversationId: "c1", assistantMessageId: "ai", status },
  ...{ parentMessageId: "me", startedAt: NOW, updatedAt: NOW, messagePath: [], rawEvents: [] },
});
const chunk = (delta: string) => ({ type: "TEXT_MESSAGE_CHUNK", delta });
const events = (...said: unknown[]) => ({ type: "events", run: run("running"), events: said });
const WRITING = message("ai", "ai", "", { parentMessageId: "me", streamingStatus: "running" });
const STARTED = {
  detail: { ...SUMMARY, messages: [message("me", "user", "Hi"), WRITING], activeRunId: "ai" },
  summary: { ...SUMMARY, activeRunId: "ai", isStreaming: true },
  ...{ run: run("running"), message: WRITING },
};
const ends = (text: string) => ({
  ...{ type: "terminal", run: run("completed"), summary: SUMMARY },
  message: message("ai", "ai", text, {
    ...{ parentMessageId: "me", streamingStatus: "completed", rawEvents: [chunk(text)] },
  }),
});

const START = "/inference/runs/u1/start";
const HEAR = "/voice/agent/u1/transcribe";
const SPEAK = "/voice/agent/u1/speak";
const voice = () => useVoice.getState();
const wait = (ms = 20) => jest.advanceTimersByTimeAsync(ms);
const calls = (path: string) => platform.calls.filter((call) => call.path === path);
const said = () => calls(SPEAK).map(({ body }) => (body as { text: string }).text);
/** Tenths of a second at the microphone, loud or quiet. */
const sound = (tenths: number, level: number) => {
  for (let index = 0; index < tenths; index += 1)
    mockPhone.buffer({
      ...{ data: new Int16Array(1600).fill(level).buffer, sampleRate: 16_000 },
      ...{ channels: 1, timestamp: 0 },
    });
};
const talk = async () => {
  sound(5, 20);
  sound(10, 6000);
  sound(9, 20);
  await wait();
};
/** The piece being heard comes to its end. */
const heardOut = async () => {
  mockPhone.status({ didJustFinish: true, playing: false, currentTime: 1, duration: 1 });
  await wait(300);
};

let live: LiveAnswer[];
let leave: (handover?: boolean) => void = () => {};

beforeEach(async () => {
  jest.useFakeTimers();
  Object.assign(mockPhone, { granted: true, asked: 0, open: false, playing: null, dropped: [] });
  mockPhone.released = 0;
  live = [];
  platform.reset({
    "/catalog/agents": () => [AGENT],
    "/conversations/u1/pinned": () => ({ items: [] }),
    "/conversations/u1": () => ({ items: [] }),
    "/inference/runs/u1": () => [],
    [START]: () => STARTED,
    "/inference/runs/u1/ai/cancel": () => run("cancelling"),
    "/inference/runs/u1/ai/events": () => {
      live.push(new LiveAnswer());
      return live.at(-1);
    },
    [HEAR]: () => ({ text: "What is the moon?" }),
    [SPEAK]: () => ({}),
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  await useWorkspace.getState().load();
});
afterEach(() => {
  leave();
  voice().release();
  jest.runOnlyPendingTimers();
  useWorkspace.getState().forget();
  jest.useRealTimers();
});

it("sends what was heard as a message, reads the answer out as it is written, and listens again", async () => {
  leave = voice().enter();
  await wait();
  await wait();
  expect(voice().phase).toBe("listening");
  await talk();
  expect(calls(HEAR)).toHaveLength(1);
  expect(voice().words).toBe("What is the moon?");
  expect(voice().phase).toBe("thinking");
  // Never open while it thinks or speaks.
  expect(mockPhone.open).toBe(false);
  expect(calls(START)[0].body).toMatchObject({
    message: { content: "What is the moon?", effort: "none" },
  });

  live[0].say("event", events(chunk("The moon is our neighbour. It is made of rock and")), "1");
  await wait(300);
  expect(said()).toEqual(["The moon is our neighbour."]);
  expect(voice().phase).toBe("speaking");
  live[0].say("terminal", ends("The moon is our neighbour. It is made of rock and dust."), "2");
  await wait(300);
  expect(said()).toHaveLength(2);
  await heardOut();
  expect(mockPhone.open).toBe(false);
  await heardOut();
  expect(voice().phase).toBe("listening");
  expect(mockPhone.open).toBe(true);
  // Nothing of it stays on the phone.
  expect(mockPhone.dropped).toHaveLength(2);
});

it("goes on after a sound that cannot be played, and lets go of the player at the end", async () => {
  leave = voice().enter();
  await wait();
  await wait();
  await talk();
  live[0].say("event", events(chunk("The moon is our neighbour. It is made of rock and")), "1");
  await wait(300);
  live[0].say("terminal", ends("The moon is our neighbour. It is made of rock and dust."), "2");
  await wait(300);
  const broken = mockPhone.playing;
  mockPhone.status({ error: "Source error", playing: false, currentTime: 0, duration: 0 });
  // Told twice, it is still one sound.
  mockPhone.status({ error: "Source error", playing: false, currentTime: 0, duration: 0 });
  await wait(300);
  expect(mockPhone.playing).not.toBe(broken);
  expect(voice().phase).toBe("speaking");
  await heardOut();
  expect(voice().phase).toBe("listening");
  expect(mockPhone.dropped).toHaveLength(2);
  leave();
  voice().release();
  await wait(1000);
  expect(mockPhone.released).toBe(1);
});

it("stops the answer and listens when it is cut short", async () => {
  leave = voice().enter();
  await wait();
  await wait();
  await talk();
  live[0].say("event", events(chunk("The moon is our neighbour. It is made of rock and")), "1");
  await wait(300);
  expect(mockPhone.playing).not.toBeNull();
  voice().interrupt();
  await wait(300);
  expect(calls("/inference/runs/u1/ai/cancel")).toHaveLength(1);
  expect(mockPhone.playing).toBeNull();
  expect(voice().phase).toBe("listening");
});

it("takes the answer to a question by voice, but never an approval", async () => {
  const pause = (id: string, value: unknown) => ({
    ...{ type: "CUSTOM", name: "HITL_INTERRUPT" },
    value: { thread_id: "thread", interrupt: { id, value } },
  });
  const question = { question: "Which colour?", options: [{ label: "Red" }, { label: "Blue" }] };
  platform.answers["/inference/runs/u1/ai/resume"] = () => run("running");
  leave = voice().enter();
  await wait();
  await wait();
  await talk();
  const ask = pause("i1", { type: "ask_user", questions: [question] });
  live[0].say("event", events(ask), "1-0");
  await wait(300);
  expect(said()[0]).toContain("Which colour?");
  await heardOut();
  expect(voice().phase).toBe("listening");
  platform.answers[HEAR] = () => ({ text: "The blue one" });
  await talk();
  await wait(300);
  expect(calls("/inference/runs/u1/ai/resume")).toHaveLength(1);
  expect(JSON.stringify(calls("/inference/runs/u1/ai/resume")[0].body)).toContain("The blue one");
  expect(calls(START)).toHaveLength(1);

  const write = { action_requests: [{ name: "write_file", args: { file_path: "a.md" } }] };
  live[0].say("event", events(pause("i2", write)), "2-0");
  await wait(300);
  expect(said().at(-1)).toContain("approval");
  await heardOut();
  expect(voice().phase).toBe("waiting");
  expect(mockPhone.open).toBe(false);
});

it("listens again after a breath, and says when it could not hear", async () => {
  leave = voice().enter();
  await wait();
  await wait();
  platform.answers[HEAR] = () => ({ text: "" });
  await talk();
  expect(calls(START)).toHaveLength(0);
  expect(voice()).toMatchObject({ phase: "listening", problem: null });
  platform.answers[HEAR] = () => new Refusal(409, "provider_not_connected");
  await talk();
  expect(voice()).toMatchObject({ phase: "listening", problem: "provider" });
  platform.offline = true;
  await talk();
  expect(voice()).toMatchObject({ phase: "listening", problem: "offline" });
});

it("closes the microphone when muted, when nobody speaks, and when the screen goes", async () => {
  leave = voice().enter();
  await wait();
  await wait();
  voice().toggleMute();
  expect(mockPhone.open).toBe(false);
  voice().toggleMute();
  await wait();
  expect(mockPhone.open).toBe(true);
  await wait(200_000);
  expect(mockPhone.open).toBe(false);
  expect(voice().muted).toBe(true);
  voice().toggleMute();
  await wait();
  leave();
  expect(mockPhone.open).toBe(false);
});

it("is the same call when another face takes over, and a new one after its end", async () => {
  leave = voice().enter();
  await wait();
  await talk();
  const { conversationId } = voice();
  expect(conversationId).toMatch(/^local-/);
  // The next screen comes in front before the first one is gone.
  const first = leave;
  leave = voice().enter();
  first();
  voice().release();
  await wait(1000);
  expect(voice()).toMatchObject({ conversationId, began: true });
  live[0].say("event", events(chunk("The moon is our neighbour. It is made of rock and")), "1");
  await wait(300);
  expect(voice().phase).toBe("speaking");
  leave();
  voice().release();
  await wait(1000);
  expect(voice()).toMatchObject({ conversationId: null, began: false, words: "" });
});

it("goes on speaking when only the face changes, and stops when none comes", async () => {
  leave = voice().enter();
  await wait();
  await talk();
  live[0].say("event", events(chunk("The moon is our neighbour. It is made of rock and")), "1");
  await wait(300);
  const playing = mockPhone.playing;
  expect(playing).not.toBeNull();
  leave(true);
  await wait(20);
  leave = voice().enter();
  await wait(500);
  expect(mockPhone.playing).toBe(playing);
  expect(voice().phase).toBe("speaking");
  leave(true);
  await wait(200);
  expect(mockPhone.playing).toBeNull();
  expect(voice().phase).toBe("opening");
});

it("closes the microphone at once, and opens it again for the next face", async () => {
  leave = voice().enter();
  await wait();
  expect(mockPhone.open).toBe(true);
  leave(true);
  expect(mockPhone.open).toBe(false);
  leave = voice().enter();
  await wait();
  expect(mockPhone.open).toBe(true);
  expect(mockPhone.asked).toBeLessThanOrEqual(1);
});

it("asks once for the microphone, says what to do without it, and starts when it is allowed", async () => {
  mockPhone.granted = false;
  leave = voice().enter();
  await wait();
  // Android's question puts the app away and back.
  leave();
  leave = voice().enter();
  await wait();
  expect(mockPhone.asked).toBe(1);
  expect(voice().problem).toBe("microphone");
  expect(mockPhone.open).toBe(false);
  leave();
  mockPhone.granted = true;
  leave = voice().enter();
  await wait();
  await wait();
  expect(voice()).toMatchObject({ phase: "listening", problem: null });
});

it("writes a turn as a sound file, and measures how loud it is", () => {
  const bytes = wavOf([new Int16Array([1, -2]), new Int16Array([3])], 16_000);
  expect(bytes).toHaveLength(50);
  expect(String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12))).toBe("RIFFWAVE");
  expect([...new Int16Array(bytes.buffer, 44)]).toEqual([1, -2, 3]);
  expect(loudness(new Int16Array(10).fill(16_384))).toBeCloseTo(0.5);
});

it("shows the sentence being heard, whole", () => {
  const text = "Light takes 1.3 seconds to travel it. That is quick.";
  expect(captionAt(text, 0)).toBe("Light takes 1.3 seconds to travel it.");
  expect(captionAt(text, 0.9)).toBe("That is quick.");
  expect(captionAt(text, 1)).toBe("That is quick.");
});
