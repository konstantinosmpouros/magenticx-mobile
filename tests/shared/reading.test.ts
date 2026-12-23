/** An answer read aloud: heard soon, made one piece ahead, and nothing left behind. */
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useReading } from "@/shared/voice";

import { answer, platform } from "../platform";

type Listener = (status: object) => void;
const mockPhone = { status: (() => undefined) as Listener, released: 0 };
const mockAwake = new Set<string>();
jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: async (who: string) => void mockAwake.add(who),
  deactivateKeepAwake: async (who: string) => void mockAwake.delete(who),
}));
jest.mock("expo-audio", () => ({
  AudioModule: {},
  setAudioModeAsync: async () => undefined,
  createAudioPlayer: () => ({
    addListener: (_: string, listener: Listener) => void (mockPhone.status = listener),
    replace: () => undefined,
    play: () => undefined,
    pause: () => undefined,
    remove: () => undefined,
    release: () => void (mockPhone.released += 1),
  }),
}));
jest.mock("@/shared/voice/files", () => ({
  writeSound: () => "sound",
  dropSound: () => undefined,
}));

const SPEAK = "/voice/agent/u1/speak";
const said = () =>
  platform.calls
    .filter(({ path }) => path === SPEAK)
    .map(({ body }) => (body as { text: string }).text);
const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
const heardOut = async () => {
  mockPhone.status({ didJustFinish: true, playing: false });
  await wait();
};
const reading = () => useReading.getState();

beforeEach(async () => {
  mockPhone.released = 0;
  platform.reset({ [SPEAK]: () => ({}) });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
});
afterEach(() => reading().stop());

it("asks for a short sentence first, and stays one piece ahead", async () => {
  const long = "The moon goes around the earth and always shows it the same side. ".repeat(16);
  reading().start("a", `It is a rock. ${long}`, jest.fn());
  await wait();
  expect(said()).toHaveLength(2);
  expect(said()[0]).toBe("It is a rock.");
  expect(said()[1].length).toBeGreaterThan(400);
  await heardOut();
  expect(said()).toHaveLength(3);
  expect([...mockAwake]).toEqual(["reading"]);
  for (let left = 3; left > 0; left -= 1) await heardOut();
  // Everything was said, once.
  expect(said().join(" ")).toBe(`It is a rock. ${long}`.trim());
  expect(reading().id).toBeNull();
  expect(mockAwake.size).toBe(0);
  expect(mockPhone.released).toBe(1);
});

it("reads an answer of one line, without an end to its sentence", async () => {
  reading().start("a", "Blue", jest.fn());
  await wait();
  expect(said()).toEqual(["Blue"]);
  await heardOut();
  expect(reading().id).toBeNull();
});
