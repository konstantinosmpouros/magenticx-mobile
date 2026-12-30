/** The screens with the sample work: what a person reads and can do. */
import type { ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Clipboard from "expo-clipboard";
import { AccessibilityInfo } from "react-native";

import { ApprovalScreen } from "@/features/approvals/components/ApprovalScreen";
import { AvatarScreen } from "@/features/avatar/components/AvatarScreen";
import { ChatScreen } from "@/features/chat/components/ChatScreen";
import { ConversationsPanel } from "@/features/conversations/components/ConversationsPanel";
import { DeleteSheet } from "@/features/conversations/components/DeleteSheet";
import { ReportSheet } from "@/features/conversations/components/ReportSheet";
import { AgentsSheet } from "@/features/home/components/AgentsSheet";
import { HomeScreen } from "@/features/home/components/HomeScreen";
import { NotificationsSheet } from "@/features/notifications/components/NotificationsSheet";
import { VoiceScreen } from "@/features/voice/components/VoiceScreen";
import { createTimeline } from "@/core";
import { startI18n } from "@/shared/i18n";
import { usePreferences } from "@/shared/preferences";
import { useSession } from "@/shared/session";
import { Dock, nod } from "@/shared/ui/dock";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { isCall } from "@/shared/ui/dock/geometry";
import { useNodStore } from "@/shared/ui/dock/useNod";
import { MenuHost } from "@/shared/ui/menu";
import { usePanels } from "@/shared/ui/panels";
import { useVoice } from "@/shared/voice";
import { useWorkspace } from "@/shared/workspace";

import { showSample } from "../sample";

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: () => true,
};
const mockResume = jest.fn();
jest.mock("@/core", () => ({
  ...jest.requireActual("@/core"),
  resumeInferenceRun: (...said: unknown[]) => mockResume(...said),
}));
// Nothing is laid out here, so nothing can be measured.
jest.mock("@/shared/ui/menu/whereIs", () => ({
  corner: { current: null },
  whereIs: (_: unknown, tell: (spot: object) => void) =>
    tell({ x: 0, y: 100, width: 100, height: 40 }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
  usePathname: () => "/chat/bill",
}));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  startI18n();
  mockResume.mockResolvedValue({});
  useSession.setState({ user: { id: "u1" } as never });
  showSample();
  usePanels.getState().closeAll();
});
afterEach(() => jest.useRealTimers());

const dock = () => useDockStore.getState().config;
const announced = jest.spyOn(AccessibilityInfo, "announceForAccessibility");

it("starts a conversation from home, with the agent chosen in the bar", async () => {
  await render(
    <>
      <HomeScreen />
      <Dock />
      <AgentsSheet />
    </>,
  );
  // At rest the bar only says who it is written to. The choice comes with the writing.
  expect(screen.queryByRole("button", { name: "Agent: Omni" })).toBeNull();
  await fireEvent(screen.getByLabelText("Write to Omni"), "focus");
  await fireEvent.press(screen.getByRole("button", { name: "Agent: Omni" }));
  await fireEvent.press(screen.getByRole("radio", { name: /Deep Research/ }));
  expect(screen.getByRole("button", { name: "Agent: Deep Research" })).toBeTruthy();
  expect(dock()?.composer?.placeholder).toBe("Write to Deep Research");

  await act(async () => dock()?.composer?.onSend("Hello", []));
  const [path] = mockRouter.push.mock.calls[0];
  expect(useWorkspace.getState().conversations[path.replace("/chat/", "")]).toMatchObject({
    agent: { id: "research" },
    messages: [{ role: "user", text: "Hello" }],
  });
});

it("ends the bar with the pet to talk to, or with the way to send once there is something", async () => {
  await render(
    <>
      <HomeScreen />
      <Dock />
    </>,
  );
  const field = screen.getByLabelText("Write to Omni");
  await fireEvent(field, "focus");
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Talk to Omni" }));
  expect(mockRouter.push).toHaveBeenLastCalledWith("/voice");
  await fireEvent.changeText(field, "Hello");
  expect(screen.queryByRole("button", { name: "Talk to Omni" })).toBeNull();
  // Left with words in it, it stays open: they are not hidden.
  await fireEvent(field, "blur");
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  expect(mockRouter.push).toHaveBeenLastCalledWith(expect.stringMatching(/^\/chat\//));
});

it("moves between text, voice and avatar without piling them up", async () => {
  const later = Date.now() + 10_000;
  const clock = jest.spyOn(Date, "now").mockReturnValue(later);
  const at = (page: ReactNode) => (
    <>
      {page}
      <Dock />
    </>
  );
  await render(at(<HomeScreen />));
  await fireEvent.press(screen.getByRole("tab", { name: "Voice" }));
  // A second tap before the first one was answered opens nothing more.
  await fireEvent.press(screen.getByRole("tab", { name: "Avatar" }));
  expect(mockRouter.push.mock.calls).toEqual([["/voice"]]);
  await screen.rerender(at(<VoiceScreen />));
  expect(screen.getByRole("tab", { name: "Voice" })).toBeSelected();
  clock.mockReturnValue(later + 1000);
  await fireEvent.press(screen.getByRole("tab", { name: "Avatar" }));
  expect(mockRouter.replace).toHaveBeenCalledWith("/avatar");
  clock.mockReturnValue(later + 2000);
  await fireEvent.press(screen.getByRole("tab", { name: "Text" }));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
  clock.mockRestore();
});

it("gives voice and avatar the same two controls, which say how things are", async () => {
  const controls = () => {
    const { shape, actions } = useDockStore.getState().config!;
    const { left, right } = actions!;
    return {
      round: isCall(shape),
      left: [left.icon, left.caption, left.quiet],
      right: right.caption,
    };
  };
  useVoice.setState({ muted: false });
  await render(<VoiceScreen />);
  const inVoice = controls();
  await screen.rerender(<AvatarScreen />);
  expect(controls()).toEqual(inVoice);
  await act(async () => useVoice.setState({ muted: true, problem: null }));
  expect(controls()).toMatchObject({ round: true, left: ["micOff", "Muted", true], right: "End" });
  await act(async () => useVoice.setState({ muted: false }));
  expect(controls()).toMatchObject({ left: ["mic", "Mic on", false] });
});

it("keeps the character and what each one wears", async () => {
  await render(<AvatarScreen />);
  await fireEvent.press(screen.getByRole("button", { name: "Character: Auri" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Cap" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Gala" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Sunglasses" }));
  expect(usePreferences.getState()).toMatchObject({
    avatar: "gala",
    avatarLooks: { auri: { hat: "cap", glasses: "none" }, gala: { hat: "none", glasses: "sun" } },
  });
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
  await fireEvent.press(screen.getByRole("button", { name: /Omni: Gmail/ }));
  expect(mockRouter.push).toHaveBeenCalledWith("/approvals/offer?from=notifications");
  expect(usePanels.getState().sheet).toBeNull();
  await act(async () => useWorkspace.setState({ waiting: [] }));
  await act(async () => usePanels.getState().openSheet("notifications"));
  expect(screen.getByText(/Nothing new/)).toBeTruthy();
});

it("asks one question after the other, and sends the answers together", async () => {
  usePanels.getState().openSheet("notifications");
  await render(<NotificationsSheet />);
  await fireEvent.press(screen.getByRole("button", { name: "All of Greece" }));
  expect(mockResume).not.toHaveBeenCalled();
  expect(screen.getByText("2 of 2")).toBeTruthy();
  await fireEvent.press(screen.getByRole("checkbox", { name: "2025" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "2026" }));
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(mockResume.mock.calls[0][2]).toMatchObject({
    decision: "approve",
    value: {
      answers: [
        { id: "q1", selected: ["All of Greece"], text: "" },
        { id: "q2", selected: ["2025", "2026"], text: "" },
      ],
    },
  });
  expect(screen.queryByText("Which years?")).toBeNull();
});

it("answers a question in the person's own words, from the bar of its conversation", async () => {
  await render(<ChatScreen conversationId="solar" />);
  await act(async () => {
    useWorkspace.setState(({ conversations }) => ({
      conversations: { ...conversations, solar: { ...conversations.brief, id: "solar" } },
    }));
  });
  expect(dock()?.composer).toMatchObject({ placeholder: "Your own answer", wordsOnly: true });
  await act(async () => dock()?.composer?.onSend("Only the islands", []));
  expect(screen.getByText("Which years?")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "You decide" }));
  expect(mockResume.mock.calls[0][2]).toMatchObject({
    decision: "approve",
    value: { answers: [{ text: "Only the islands" }, { selected: [], text: "" }] },
  });
});

it("finds a past conversation whatever the capitals, and opens it on top of home", async () => {
  await render(<ConversationsPanel />);
  expect(screen.getByRole("button", { name: /Solar panels.*working/ })).toBeTruthy();
  // While the panel is away, nothing written elsewhere ends up in its search.
  expect(screen.getByLabelText("Search conversations").props.editable).toBe(false);
  await act(async () => usePanels.getState().openMenu());
  await fireEvent.changeText(screen.getByLabelText("Search conversations"), "NOVEMBER");
  expect(screen.queryByRole("button", { name: /Morning brief/ })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: /November invoices/ }));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
  expect(mockRouter.push).toHaveBeenCalledWith("/chat/invoices");
});

it("shows each request in full, approves only by holding, and sends the decisions together", async () => {
  await render(<ApprovalScreen requestId="offer" fromNotifications />);
  expect(screen.getByRole("header", { name: /Gmail/ })).toBeTruthy();
  expect(screen.getByText("maria.lekka@example.com")).toBeTruthy();
  expect(dock()?.actions?.right).toMatchObject({ label: "Approve", hold: true });
  await act(async () => dock()?.actions?.right.onPress());
  expect(mockResume).not.toHaveBeenCalled();
  expect(screen.getByText("rm -r drafts")).toBeTruthy();
  expect(useNodStore.getState().now).toMatchObject({ yes: true, word: "Approved · 1 of 2" });
  expect(announced).toHaveBeenLastCalledWith("Approved · 1 of 2");
  await act(async () => dock()?.actions?.left.onPress());
  expect(mockResume.mock.calls[0].slice(1)).toEqual([
    "bill-answer",
    {
      ...{ interruptId: "pause", threadId: "thread", decision: "approve" },
      decisions: [{ decision: "approve" }, { decision: "reject" }],
    },
  ]);
  expect(announced).toHaveBeenLastCalledWith(expect.stringMatching(/Your answers are in/));
  expect(useNodStore.getState().now).toMatchObject({ yes: false, word: "Denied · 2 of 2" });
  // Settled, and nothing is shown in between: ten of them would take a minute.
  expect(useWorkspace.getState().waiting.map((item) => item.id)).toEqual(["scope"]);
  expect(mockRouter.back).toHaveBeenCalled();
  // Something else still waits, so the panel comes back with it.
  expect(usePanels.getState().sheet).toBe("notifications");
});

it("never says a denied request was approved", async () => {
  await render(<ApprovalScreen requestId="offer" />);
  await act(async () => dock()?.actions?.left.onPress());
  await act(async () => dock()?.actions?.left.onPress());
  expect(mockResume.mock.calls[0][2]).toMatchObject({ decision: "reject" });
  expect(announced).toHaveBeenLastCalledWith(expect.stringMatching(/Denied/));
});

it("goes straight on to the next request of the same conversation", async () => {
  const [offer] = useWorkspace.getState().waiting.filter(({ id }) => id === "offer");
  const elsewhere = { ...offer, id: "elsewhere", conversationId: "other" };
  const second = { ...offer, id: "second", runId: "second-answer" };
  useWorkspace.setState({ waiting: [offer, elsewhere, second] });
  await render(<ApprovalScreen requestId="offer" />);
  await act(async () => dock()?.actions?.right.onPress());
  await act(async () => dock()?.actions?.right.onPress());
  expect(mockRouter.replace.mock.calls).toEqual([["/approvals/second"]]);
  expect(mockRouter.back).not.toHaveBeenCalled();
});

it("asks again when the decision did not arrive", async () => {
  mockResume.mockRejectedValueOnce(new Error("lost"));
  await render(<ApprovalScreen requestId="offer" />);
  await act(async () => dock()?.actions?.right.onPress());
  await act(async () => dock()?.actions?.right.onPress());
  // Only the first one was taken: nobody is told that the last one was.
  expect(announced.mock.calls).toEqual([["Approved · 1 of 2"]]);
  expect(useNodStore.getState().now?.word).toBe("Approved · 1 of 2");
  expect(mockRouter.back).not.toHaveBeenCalled();
  expect(screen.getByText(/did not arrive/)).toBeTruthy();
  await act(async () => dock()?.actions?.right.onPress());
  expect(announced).toHaveBeenLastCalledWith(expect.stringMatching(/Approved/));
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});

it("says so when a request is no longer there", async () => {
  await render(<ApprovalScreen requestId="unknown" />);
  expect(screen.getByRole("header", { name: /already been answered/ })).toBeTruthy();
  expect(dock()?.actions).toBeUndefined();
});

it("draws the agent's text, chart and steps, without the marks of its sources", async () => {
  await render(<ChatScreen conversationId="bill" />);
  expect(
    screen.getByLabelText(/Electricity per month: Sep 254 kWh, Oct 268 kWh, Nov 412 kWh/),
  ).toBeTruthy();
  expect(screen.getByText("The water heater.")).toBeTruthy();
  await fireEvent.press(screen.getByText("Worked for 12s"));
  expect(screen.getByLabelText("Read bill-nov.pdf, 4s")).toBeTruthy();
});

it("leads a conversation with its title, and offers what can be done with it", async () => {
  await render(
    <>
      <ChatScreen conversationId="bill" />
      <MenuHost />
      <DeleteSheet />
    </>,
  );
  expect(screen.getByRole("button", { name: /^Conversations/ })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  expect(usePanels.getState().sheet).toBe("share");
  await fireEvent.press(
    screen.getByRole("button", { name: "Electricity bill, Conversation options" }),
  );
  // It has a button of its own there.
  expect(screen.queryByRole("menuitem", { name: "Share" })).toBeNull();
  await fireEvent.press(screen.getByRole("menuitem", { name: "Delete" }));
  await act(async () => jest.advanceTimersByTime(300));
  // Nothing is gone before the person has said so twice.
  expect(screen.getByText(/“Electricity bill” will be deleted/)).toBeTruthy();
  expect(useWorkspace.getState().conversations.bill).toBeDefined();
  await fireEvent.press(screen.getByRole("button", { name: "New conversation" }));
  expect(mockRouter.dismissTo).toHaveBeenLastCalledWith("/");
});

it("begins a private conversation from home, and says so until it has begun", async () => {
  await render(<HomeScreen />);
  const mask = () => screen.getByRole("switch", { name: "Private chat" });
  expect(mask()).not.toBeChecked();
  await fireEvent.press(mask());
  expect(mask()).toBeChecked();
  expect(screen.getByText("Kept out of your chat list, search and memory.")).toBeTruthy();
  await act(async () => void useWorkspace.getState().begin("Between us"));
  expect(mask()).not.toBeChecked();
});

it("offers nothing that takes a private conversation outside", async () => {
  useWorkspace.setState(({ conversations, recent }) => ({
    conversations: { ...conversations, bill: { ...conversations.bill, private: true } },
    recent: recent.filter(({ id }) => id !== "bill"),
  }));
  await render(
    <>
      <ChatScreen conversationId="bill" />
      <MenuHost />
    </>,
  );
  expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
  expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Private chat, Conversation options" }));
  expect(screen.getAllByRole("menuitem")).toHaveLength(2);
  expect(screen.getByRole("menuitem", { name: "Save chat" })).toBeTruthy();
  expect(screen.getByRole("menuitem", { name: "Find in chat" })).toBeTruthy();
});

it("sends a report only with a reason", async () => {
  await act(async () =>
    usePanels.getState().openSheet("report", { conversationId: "bill", messageId: "x" }),
  );
  await render(<ReportSheet />);
  expect(screen.getByRole("header", { name: "Report response" })).toBeTruthy();
  const send = () => screen.getByRole("button", { name: "Send report" });
  expect(send()).toBeDisabled();
  await fireEvent.press(screen.getByRole("radio", { name: "Wrong" }));
  expect(send()).toBeEnabled();
});

it("finds words in the conversation and counts the messages that hold them", async () => {
  await render(
    <>
      <ChatScreen conversationId="bill" />
      <MenuHost />
    </>,
  );
  await fireEvent.press(screen.getByRole("button", { name: /Conversation options$/ }));
  await fireEvent.press(screen.getByRole("menuitem", { name: "Find in chat" }));
  await act(async () => jest.advanceTimersByTime(300));
  await fireEvent.changeText(screen.getByLabelText("Find in chat"), "WATER");
  expect(screen.getByText("1/1")).toBeTruthy();
  expect(screen.getByText("water")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Close find" }));
  expect(screen.getByRole("button", { name: /^Electricity bill, / })).toBeTruthy();
});

it("edits a held message in the bar, and gives the old draft back", async () => {
  await render(
    <>
      <ChatScreen conversationId="bill" />
      <Dock />
      <MenuHost />
    </>,
  );
  await fireEvent.changeText(screen.getByLabelText("Message"), "A draft");
  await fireEvent(screen.getByText(/Why was my electricity/), "longPress");
  await fireEvent.press(screen.getByRole("menuitem", { name: "Edit message" }));
  // The menu closes first, and then the bar takes the words.
  await act(async () => jest.advanceTimersByTime(300));
  await act(async () => jest.advanceTimersByTime(300));
  expect(screen.getByLabelText("Edit message").props.defaultValue).toMatch(/^Why was my/);
  await fireEvent.press(screen.getByRole("button", { name: "Leave it as it was" }));
  await act(async () => jest.advanceTimersByTime(300));
  expect(screen.getByLabelText("Message").props.defaultValue).toBe("A draft");
});

it("takes an answer that went on after a sub-agent's report as one: given again, copied and turned back whole", async () => {
  const part = (id: string, text: string) => ({
    ...{ id, role: "assistant" as const, running: false },
    timeline: { ...createTimeline(), blocks: [{ id, kind: "content" as const, text }] },
  });
  const retry = jest.fn(async () => null);
  const turn = jest.fn();
  const messages = [
    { id: "ask", role: "user" as const, text: "Two guides" },
    { ...part("begun", "Both are at work."), versions: { ids: ["old", "begun"], at: 1 } },
    part("rome", "Rome is ready."),
    { ...part("vienna", "Vienna is ready."), versions: { ids: ["vienna", "late"], at: 0 } },
  ];
  useWorkspace.setState(({ conversations }) => ({
    ...{ retry, turn, waiting: [], open: async () => true },
    conversations: { ...conversations, brief: { ...conversations.brief, messages } },
  }));
  const copied = jest.spyOn(Clipboard, "setStringAsync").mockResolvedValue(true);
  await render(<ChatScreen conversationId="brief" />);

  await fireEvent.press(screen.getByRole("button", { name: "Copy" }));
  expect(copied).toHaveBeenCalledWith("Both are at work.\n\nRome is ready.\n\nVienna is ready.");
  await fireEvent.press(screen.getByRole("button", { name: "Earlier version" }));
  expect(turn).toHaveBeenCalledWith("brief", "old");
  // The number answers the touch, before the other version is drawn.
  expect(screen.getByLabelText("Version 1 of 2")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledWith("brief", "begun");
});

it("lets the pet answer over whatever stands there, and gives its line back", async () => {
  await render(
    <>
      <ApprovalScreen requestId="offer" />
      <Dock />
    </>,
  );
  await act(async () => nod(true, "Approved"));
  expect(screen.getByText("Approved", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByText("Hold Approve to confirm")).toBeNull();
  await act(async () => jest.advanceTimersByTime(1200));
  expect(useNodStore.getState().now).toBeNull();
  expect(screen.getByText("Hold Approve to confirm")).toBeTruthy();
});
