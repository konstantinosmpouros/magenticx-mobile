/** The screens with the sample work: what a person reads and can do. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ApprovalScreen } from "@/features/approvals/components/ApprovalScreen";
import { ChatScreen } from "@/features/chat/components/ChatScreen";
import { ConversationsPanel } from "@/features/conversations/components/ConversationsPanel";
import { AgentsSheet } from "@/features/home/components/AgentsSheet";
import { HomeScreen } from "@/features/home/components/HomeScreen";
import { NotificationsSheet } from "@/features/notifications/components/NotificationsSheet";
import { VoiceScreen } from "@/features/voice/components/VoiceScreen";
import { startI18n } from "@/shared/i18n";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: () => true,
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  startI18n();
  useWorkspace.getState().loadSample("en");
  usePanels.getState().closeAll();
});
afterEach(() => jest.useRealTimers());

const dock = () => useDockStore.getState().config;

it("starts a conversation from home, with the agent whose name is the title", async () => {
  await render(
    <>
      <HomeScreen />
      <AgentsSheet />
    </>,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Agent: Omni" }));
  await fireEvent.press(screen.getByRole("radio", { name: /Deep Research/ }));
  expect(screen.getByRole("button", { name: "Agent: Deep Research" })).toBeTruthy();
  expect(dock()?.composer?.placeholder).toBe("Write to Deep Research");

  await act(async () => dock()?.composer?.onSend("Hello", []));
  const [path] = mockRouter.push.mock.calls[0];
  const id = path.replace("/chat/", "");
  expect(useWorkspace.getState().conversations[id]).toMatchObject({ agent: "Deep Research" });
  expect(useWorkspace.getState().recent[0]).toMatchObject({ id, title: "Hello", day: "today" });
});

it("moves between text, voice and avatar without piling them up", async () => {
  await render(<HomeScreen />);
  await fireEvent.press(screen.getByRole("tab", { name: "Voice" }));
  expect(mockRouter.push).toHaveBeenCalledWith("/voice");
  await screen.rerender(<VoiceScreen />);
  await fireEvent.press(screen.getByRole("tab", { name: "Avatar" }));
  expect(mockRouter.replace).toHaveBeenCalledWith("/avatar");
  await fireEvent.press(screen.getByRole("tab", { name: "Text" }));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
});

it("lets the agent be changed in voice too", async () => {
  await render(
    <>
      <VoiceScreen />
      <AgentsSheet />
    </>,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Agent: Omni" }));
  await fireEvent.press(screen.getByRole("radio", { name: /Invoices/ }));
  expect(screen.getByRole("button", { name: "Agent: Invoices" })).toBeTruthy();
});

it("keeps notifications to what waits for the person, and says when nothing does", async () => {
  usePanels.getState().openSheet("notifications");
  await render(<NotificationsSheet />);
  await fireEvent.press(screen.getByRole("button", { name: "All of Greece" }));
  expect(useWorkspace.getState().waiting.map((item) => item.id)).toEqual(["offer"]);
  await fireEvent.press(screen.getByRole("button", { name: /Send the offer/ }));
  expect(mockRouter.push).toHaveBeenCalledWith("/approvals/offer");
  expect(usePanels.getState().sheet).toBeNull();
  await act(async () => useWorkspace.getState().settle("offer"));
  await act(async () => usePanels.getState().openSheet("notifications"));
  expect(screen.getByText(/Nothing new/)).toBeTruthy();
});

it("finds a past conversation whatever the capitals, and opens it on top of home", async () => {
  await render(<ConversationsPanel />);
  expect(screen.getByRole("button", { name: /Solar panels.*working/ })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Search conversations"), "NOVEMBER");
  expect(screen.queryByRole("button", { name: /Morning brief/ })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: /November invoices/ }));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
  expect(mockRouter.push).toHaveBeenCalledWith("/chat/invoices");
});

it("drops the dot once the message has been seen, and shows running work in its conversation", async () => {
  const unread = () => useWorkspace.getState().recent.filter((item) => item.unread).length;
  expect(unread()).toBe(1);
  await render(<ChatScreen conversationId="brief" />);
  expect(unread()).toBe(0);
  await screen.rerender(<ChatScreen conversationId="solar" />);
  expect(screen.getByRole("progressbar", { name: "Reading source 9 of 14" })).toBeTruthy();
});

it("shows the whole request and approves only by holding", async () => {
  await render(<ApprovalScreen requestId="offer" />);
  expect(screen.getByText("maria.lekka@example.com")).toBeTruthy();
  expect(screen.getByText(/€7,900 with installation/)).toBeTruthy();
  expect(dock()?.actions?.right).toMatchObject({ label: "Approve", hold: true });
  await act(async () => dock()?.actions?.right.onPress());
  expect(screen.getByRole("header", { name: "Sent to Maria." })).toBeTruthy();
  // Already settled: leaving before the result fades must not bring the request back.
  expect(useWorkspace.getState().waiting.map((item) => item.id)).toEqual(["scope"]);
  await act(async () => jest.advanceTimersByTime(2500));
  expect(mockRouter.back).toHaveBeenCalled();
  // Something else still waits, so the panel comes back with it.
  expect(usePanels.getState().sheet).toBe("notifications");
});

it("never says a denied request was sent", async () => {
  await render(<ApprovalScreen requestId="offer" />);
  await act(async () => dock()?.actions?.left.onPress());
  expect(screen.queryByText("Sent to Maria.")).toBeNull();
  expect(screen.getByRole("header", { name: /Not sent/ })).toBeTruthy();
});

it("says so when a request is no longer there", async () => {
  await render(<ApprovalScreen requestId="unknown" />);
  expect(screen.getByRole("header", { name: /already been answered/ })).toBeTruthy();
  expect(dock()?.actions).toBeUndefined();
});

it("draws the agent's text, chart and steps, then streams an answer to a new message", async () => {
  await render(<ChatScreen conversationId="bill" />);
  expect(
    screen.getByLabelText(/Electricity per month: Sep 254 kWh, Oct 268 kWh, Nov 412 kWh/),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("3 steps in 12 s"));
  expect(screen.getByText("bill-nov.pdf")).toBeTruthy();
  await act(async () => dock()?.composer?.onSend("Hello", []));
  expect(screen.getByText("Hello")).toBeTruthy();
  expect(dock()?.pet.state).toBe("thinking");
  await act(async () => jest.advanceTimersByTime(6000));
  expect(screen.getByText(/This is a sample answer/)).toBeTruthy();
});
