/** A message said instead of written: what is heard, what comes back, and what counts for nothing. */
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useDictation } from "@/shared/voice";
import { LONGEST_MS } from "@/shared/voice/useDictation";

import { answer, platform } from "../platform";

type Listener = (event: unknown) => void;
const mockPhone = { granted: true, open: false, hear: (() => undefined) as Listener };
jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("expo-audio", () => ({
  getRecordingPermissionsAsync: async () => ({ granted: mockPhone.granted }),
  requestRecordingPermissionsAsync: async () => ({ granted: mockPhone.granted }),
  AudioModule: {
    AudioStream: class {
      addListener(_: string, listener: Listener) {
        mockPhone.hear = listener;
        return { remove: () => undefined };
      }
      start = async () => void (mockPhone.open = true);
      stop = () => void (mockPhone.open = false);
      release = () => undefined;
    },
  },
}));

const PATH = "/speech/dictation/u1";
const dictation = () => useDictation.getState();
const speak = () =>
  mockPhone.hear({ data: new Int16Array(1600).fill(6000).buffer, sampleRate: 16_000 });
const sent = () => platform.calls.filter(({ path }) => path === PATH).length;

beforeEach(async () => {
  Object.assign(mockPhone, { granted: true, open: false });
  platform.reset({ [PATH]: () => ({ text: " Buy milk. " }) });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  dictation().cancel();
});

it("writes down what was said, and closes the microphone before it does", async () => {
  const onWords = jest.fn();
  await dictation().start(onWords);
  expect(mockPhone.open).toBe(true);
  speak();
  speak();
  const done = dictation().finish();
  expect(dictation().phase).toBe("writing");
  expect(mockPhone.open).toBe(false);
  await done;
  expect(onWords.mock.calls).toEqual([["Buy milk."]]);
  expect(dictation()).toMatchObject({ phase: "off", problem: null });
});

it("forgets what was cancelled, also while it is being written down", async () => {
  const onWords = jest.fn();
  await dictation().start(onWords);
  speak();
  dictation().cancel();
  expect(mockPhone.open).toBe(false);
  expect(sent()).toBe(0);
  await dictation().start(onWords);
  speak();
  const late = dictation().finish();
  dictation().cancel();
  await late;
  expect(onWords).not.toHaveBeenCalled();
  expect(dictation()).toMatchObject({ phase: "off", problem: null });
});

it("says why there are no words", async () => {
  const attempt = async () => {
    await dictation().start(jest.fn());
    speak();
    await dictation().finish();
    return dictation().problem;
  };
  platform.answers[PATH] = () => ({ text: "" });
  expect(await attempt()).toBe("unheard");
  platform.offline = true;
  expect(await attempt()).toBe("offline");
  platform.offline = false;
  mockPhone.granted = false;
  expect(await attempt()).toBe("microphone");
});

it("ends by itself when the microphone was forgotten open", async () => {
  jest.useFakeTimers();
  await dictation().start(jest.fn());
  speak();
  jest.advanceTimersByTime(LONGEST_MS);
  jest.useRealTimers();
  expect(mockPhone.open).toBe(false);
  dictation().cancel();
});
