/** Notifications: the platform knows where this phone is, and a tap leads to what it was about. */
import { act, render } from "@testing-library/react-native";
import { AppState, Platform } from "react-native";

import { showLanguage, startI18n } from "@/shared/i18n";
import { startPush, usePush } from "@/shared/push";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useVoice } from "@/shared/voice";
import {
  useWorkspace,
  type Conversation,
  type ConversationSummary,
  type WaitingItem,
} from "@/shared/workspace";

import { phone } from "../phone";
import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
// The tests pass for Expo Go, which has no messages from outside.
jest.mock("expo", () => ({ ...jest.requireActual("expo"), isRunningInExpoGo: () => false }));
jest.mock("expo-notifications", () => jest.requireActual("../phone").notifications);
const mockOpened = jest.fn(async (_: string) => undefined);
jest.mock("expo-web-browser", () => ({ openBrowserAsync: (url: string) => mockOpened(url) }));
const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const DEVICE = "/notifications/u1/device";
const told = () =>
  platform.calls.filter(({ path }) => path === DEVICE).map(({ method, body }) => [method, body]);
const SEEN = "/notifications/u1/seen";
const seen = () => platform.calls.filter(({ path }) => path === SEEN).map(({ body }) => body);
const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 0))));

function App({ ready = true }: { ready?: boolean }) {
  usePush(ready);
  return null;
}
const signIn = async () => {
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
};
const waits = (more: Partial<WaitingItem>) =>
  ({ id: "r1.i1", runId: "r1", conversationId: "bill", kind: "approval", ...more }) as WaitingItem;

let turn: (state: "active" | "background") => void;
beforeEach(async () => {
  Platform.OS = "android";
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
  startI18n();
  await showLanguage("en");
  phone.reset();
  jest.clearAllMocks();
  platform.reset({ [DEVICE]: () => ({}), [SEEN]: () => ({}), "/auth/logout": () => ({}) });
  useWorkspace.getState().forget();
  useVoice.setState({ conversationId: null });
  await signIn();
});

it("tells the platform where the phone is, once, and again when something of it changes", async () => {
  const view = await render(<App />);
  await settle();
  expect(told()).toEqual([["PUT", { token: "fcm-1", language: "en" }]]);
  expect(phone.channels[0]).toEqual(["conversations", expect.objectContaining({ importance: 6 })]);
  await act(async () => void (await showLanguage("el")));
  await settle();
  phone.tokens.forEach((tell) => tell({ data: "fcm-2" }));
  await settle();
  expect(told().slice(1)).toEqual([
    ["PUT", { token: "fcm-1", language: "el" }],
    ["PUT", { token: "fcm-2", language: "el" }],
  ]);
  await view.unmount();
});

it("takes the phone back where Android lets nothing through", async () => {
  phone.granted = false;
  await render(<App />);
  await settle();
  expect(told()).toEqual([["DELETE", undefined]]);
  expect(phone.asked).toBe(0);
});

it("says it again after no answer, and not on a platform without notifications", async () => {
  platform.offline = true;
  await render(<App />);
  await settle();
  platform.offline = false;
  platform.answers = { [DEVICE]: () => 404 };
  phone.tokens.forEach((tell) => tell({ data: "fcm-1" }));
  await settle();
  phone.tokens.forEach((tell) => tell({ data: "fcm-1" }));
  await settle();
  expect(told()).toHaveLength(1);
});

it("lets the address die with the sign-out", async () => {
  await render(<App />);
  await settle();
  await act(async () => void (await useSession.getState().leave()));
  await settle();
  expect(phone.forgotten).toBe(1);
  await act(signIn);
  await settle();
  expect(told().filter(([method]) => method === "PUT")).toHaveLength(2);
});

it("does nothing for a guest", async () => {
  useSession.getState().visit({ id: "guest", username: "guest" } as never, async () => {
    throw new Error("nobody asks");
  });
  await render(<App />);
  await act(async () => useWorkspace.setState({ front: "bill" }));
  await settle();
  expect(platform.calls).toEqual([]);
  expect(phone.channels).toEqual([]);
});

it("opens the conversation of the tap that started the app, once the screens are there", async () => {
  phone.tap({ kind: "answer", targetKind: "run", targetId: "r1", conversationId: "bill" });
  const view = await render(<App ready={false} />);
  expect(mockRouter.push).not.toHaveBeenCalled();
  await view.rerender(<App />);
  expect(mockRouter.push).toHaveBeenCalledWith("/chat/bill");
  expect(phone.last).toBeNull();
});

it("goes on to the request, and only once its own conversation has brought it", async () => {
  await render(<App />);
  await act(async () => phone.tap({ kind: "needs_you", targetId: "r1", conversationId: "bill" }));
  expect(mockRouter.push).toHaveBeenCalledTimes(1);
  const other = waits({ id: "r2.i1", runId: "r2" });
  await act(async () => useWorkspace.setState({ front: "bill", waiting: [other] }));
  expect(mockRouter.push).toHaveBeenCalledTimes(1);
  await act(async () => useWorkspace.setState({ waiting: [other, waits({})] }));
  expect(mockRouter.push).toHaveBeenLastCalledWith("/approvals/r1.i1");
  expect(mockRouter.push).toHaveBeenCalledTimes(2);
});

it("leaves a question in its conversation", async () => {
  await render(<App />);
  await act(async () => phone.tap({ kind: "needs_you", conversationId: "bill" }));
  await act(async () =>
    useWorkspace.setState({ front: "bill", waiting: [waits({ kind: "question" })] }),
  );
  expect(mockRouter.push).toHaveBeenCalledTimes(1);
});

it("opens a workflow's run on the platform, whether it ended or waits", async () => {
  const run = { targetKind: "workflow", targetId: "run-1", workflowId: "flow-1" };
  await render(<App />);
  await act(async () => phone.tap({ kind: "automation", ...run }));
  await act(async () => phone.tap({ kind: "needs_you", ...run }));
  expect(mockOpened).toHaveBeenCalledTimes(2);
  expect(mockOpened.mock.calls[0]![0]).toMatch(
    /^https?:\/\/[^/]+\/workflows\/flow-1\/runs\/run-1$/,
  );
  await act(async () => phone.tap({ kind: "automation", ...run, workflowId: "../login" }));
  await act(async () => phone.tap({ kind: "automation", ...run, targetId: "a?next=b" }));
  expect(mockOpened).toHaveBeenCalledTimes(2);
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it("does not follow what is not one of our conversations", async () => {
  await render(<App />);
  await act(async () => phone.tap({ conversationId: "../sign-in?code=1" }));
  await act(async () => phone.tap({ url: "https://example.com" }));
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it("shows none for the conversation in front, and puts away the one it had", async () => {
  startPush();
  await render(<App />);
  await act(async () =>
    useWorkspace.setState({ front: "local-1", renamed: { "local-1": "bill" } }),
  );
  expect(phone.away).toEqual(["bill"]);
  const shown = async (conversationId: string, more = {}) =>
    (await phone.decide!({ request: { content: { data: { conversationId, ...more } } } }))
      .shouldShowBanner;
  expect(await shown("bill")).toBe(false);
  expect(await shown("trip")).toBe(true);
  expect(await shown("bill", { scheduleId: "s1" })).toBe(true);
  await act(async () => useWorkspace.setState({ front: null }));
  expect(await shown("bill")).toBe(true);
  await act(async () => useVoice.setState({ conversationId: "bill" }));
  expect(await shown("bill")).toBe(false);
  await act(async () => useSession.setState({ status: "signedOut", user: null }));
  expect(await shown("trip")).toBe(false);
});

describe("what the person sees", () => {
  const BILL = { conversation_id: "bill" };
  const said = (id: string, running: boolean) => ({ id, role: "assistant", running });
  const has = (messages: object[], more: Partial<Conversation> = {}) =>
    act(async () =>
      useWorkspace.setState({
        front: "bill",
        conversations: { bill: { id: "bill", saved: true, messages, ...more } as Conversation },
      }),
    );
  const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("is told when it comes to the front, and once more a moment later", async () => {
    await render(<App />);
    await pass(3000);
    expect(seen()).toEqual([]);
    await has([]);
    expect(seen()).toEqual([BILL]);
    await pass(2000);
    expect(seen()).toEqual([BILL, BILL]);
    await pass(60_000);
    expect(seen()).toHaveLength(2);
  });

  it("is not unread any more, unless they mark it so while they read it", async () => {
    const row = (id: string) => ({ id, unread: true }) as ConversationSummary;
    const unread = () =>
      useWorkspace
        .getState()
        .recent.filter((item) => item.unread)
        .map(({ id }) => id);
    await act(async () => useWorkspace.setState({ recent: [row("bill"), row("trip")] }));
    await render(<App />);
    await has([]);
    expect(unread()).toEqual(["trip"]);
    await pass(3000);
    await act(async () => useWorkspace.setState({ recent: [row("bill"), row("trip")] }));
    await pass(3000);
    expect(unread()).toEqual(["bill", "trip"]);
  });

  it("is told again when an answer ends or something waits, not while one is written", async () => {
    await has([said("m1", false)]);
    await render(<App />);
    await pass(3000);
    expect(seen()).toHaveLength(2);
    await has([said("m1", false), said("m2", true)]);
    await pass(3000);
    expect(seen()).toHaveLength(2);
    await act(async () => useWorkspace.setState({ waiting: [waits({})] }));
    await pass(3000);
    expect(seen()).toHaveLength(4);
    await act(async () =>
      useWorkspace.setState({ waiting: [waits({}), waits({ id: "x", conversationId: "trip" })] }),
    );
    await pass(3000);
    expect(seen()).toHaveLength(4);
    await has([said("m1", false), said("m2", false)]);
    await pass(3000);
    expect(seen()).toHaveLength(6);
  });

  it("is never told from behind, and is told on coming back", async () => {
    await render(<App />);
    await has([]);
    turn("background");
    await has([said("m1", false)]);
    await pass(3000);
    expect(seen()).toEqual([BILL]);
    turn("active");
    await pass(3000);
    expect(seen()).toHaveLength(3);
  });

  it("counts what is heard, and not what the platform does not know yet", async () => {
    await render(<App />);
    await has([], { saved: false });
    await pass(3000);
    expect(seen()).toEqual([]);
    await act(async () => useWorkspace.setState({ front: null, conversations: {} }));
    await act(async () => useVoice.setState({ conversationId: "bill" }));
    expect(seen()).toEqual([BILL]);
  });

  it("passes quietly when it does not get there", async () => {
    platform.answers = { [DEVICE]: () => ({}) };
    await render(<App />);
    await has([]);
    await pass(3000);
    expect(seen()).toEqual([BILL, BILL]);
  });
});
