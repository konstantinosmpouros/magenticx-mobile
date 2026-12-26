/** Notifications: the platform knows where this phone is, and a tap leads to what it was about. */
import { act, render } from "@testing-library/react-native";
import { Platform } from "react-native";

import { showLanguage, startI18n } from "@/shared/i18n";
import { startPush, usePush } from "@/shared/push";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useWorkspace, type WaitingItem } from "@/shared/workspace";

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

beforeEach(async () => {
  Platform.OS = "android";
  startI18n();
  await showLanguage("en");
  phone.reset();
  jest.clearAllMocks();
  platform.reset({ [DEVICE]: () => ({}), "/auth/logout": () => ({}) });
  useWorkspace.getState().forget();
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
  const shown = async (conversationId: string) =>
    (await phone.decide!({ request: { content: { data: { conversationId } } } })).shouldShowBanner;
  expect(await shown("bill")).toBe(false);
  expect(await shown("trip")).toBe(true);
  useSession.setState({ status: "signedOut", user: null });
  expect(await shown("trip")).toBe(false);
});
