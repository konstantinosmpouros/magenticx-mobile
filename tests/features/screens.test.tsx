/** The screens with the sample work: what a person reads and can do. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ApprovalScreen } from "@/features/approvals/components/ApprovalScreen";
import { ChatScreen } from "@/features/chat/components/ChatScreen";
import { HomeScreen } from "@/features/home/components/HomeScreen";
import { startI18n } from "@/shared/i18n";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { useWorkspace } from "@/shared/workspace";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  startI18n();
  useWorkspace.getState().loadSample("en");
});
afterEach(() => jest.useRealTimers());

const dock = () => useDockStore.getState().config;

it("leads home with what waits, and an answer takes its question away", async () => {
  await render(<HomeScreen />);
  expect(screen.getByRole("header", { name: "Two things need you" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "All of Greece" }));
  expect(screen.getByRole("header", { name: "One thing needs you" })).toBeTruthy();
  expect(dock()?.pet.state).toBe("happy");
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
  await render(<ChatScreen conversationId="trip" />);
  expect(
    screen.getByLabelText(/Electricity per month: Sep 254 kWh, Oct 268 kWh, Nov 412 kWh/),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("3 steps in 12 s"));
  expect(screen.getByText("bill-nov.pdf")).toBeTruthy();
  await act(async () => dock()?.composer?.onSend("Hello"));
  expect(screen.getByText("Hello")).toBeTruthy();
  expect(dock()?.pet.state).toBe("thinking");
  await act(async () => jest.advanceTimersByTime(6000));
  expect(screen.getByText(/This is a sample answer/)).toBeTruthy();
});
