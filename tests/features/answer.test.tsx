/** What an answer holds besides words: what is drawn of it, what each card says, and what it opens. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { createTimeline, finalizeTimeline, reduceTimelineEvents } from "@/core";
import { drawnBlocks } from "@/features/chat/answer";
import { ChatScreen } from "@/features/chat/components/ChatScreen";
import { cited } from "@/features/chat/sources";
import { startI18n } from "@/shared/i18n";
import { useSession } from "@/shared/session";
import { useWorkspace, type AgentMessage } from "@/shared/workspace";

import { showSample } from "../sample";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useIsFocused: () => true,
}));
const mockLoad = jest.fn();
jest.mock("@/core", () => ({
  ...jest.requireActual("@/core"),
  requestJson: (...asked: unknown[]) => mockLoad(...asked),
}));

const AT = Date.UTC(2026, 11, 23, 9);
const custom = (name: string, value: object) => ({ type: "CUSTOM", name, value, timestamp: AT });
const say = (delta: string) => ({ type: "TEXT_MESSAGE_CHUNK", delta });
const tool = (id: string) => [
  { type: "THINKING_START", timestamp: AT },
  { type: "TOOL_CALL_START", toolCallId: id, toolCallName: "web_search", timestamp: AT },
  { type: "TOOL_CALL_END", toolCallId: id, timestamp: AT },
  { type: "THINKING_END", timestamp: AT + 1000 },
];
const SOURCES = custom("SOURCES", {
  sources: [
    { id: "3fa2c1", url: "https://www.nature.com/a", title: "Solar cells", tool: "web_search" },
    {
      id: "9b02e4",
      url: "https://eur-lex.europa.eu/b",
      title: "The directive",
      tool: "web_search",
    },
  ],
});
const PATH = "/conversation/output/solar.md";
const REPORT = custom("RESEARCH_REPORT", {
  ...{ researchId: "r1", documentPath: PATH, title: "Solar in cities", gist: "It pays off." },
  ...{ sourceCount: 2, citedCount: 1, citedIds: ["3fa2c1"], openQuestions: [], status: "done" },
});
const PROGRESS = custom("RESEARCH_PROGRESS", {
  ...{ researchId: "r1", stage: "reading", progress: 0.4, title: "Solar in cities" },
  plan: { questions: [{ id: "q1", text: "What does it cost?", status: "active" }], note: null },
  counters: { sources: 1, toolCalls: 2, elapsedS: 5, outputTokens: 10 },
  limits: { sources: 25, toolCalls: 40, seconds: 480, outputTokens: 9000 },
  log: { ts: AT, text: "Reading nature.com", kind: "read" },
});
const present = (id: string, path: string) =>
  custom("PRESENT_ARTIFACT", {
    ...{ artifact_id: id, path, filename: path.split("/").at(-1), title: `File ${id}` },
  });

const fold = (events: Record<string, unknown>[], running = false) => {
  const timeline = reduceTimelineEvents(createTimeline(), events);
  return running ? timeline : finalizeTimeline(timeline, "completed");
};
const kinds = (events: Record<string, unknown>[], running = false) =>
  drawnBlocks(fold(events, running), running).map(({ kind }) => kind);

async function show(events: Record<string, unknown>[], more: Partial<AgentMessage> = {}) {
  const running = more.running ?? false;
  const answer: AgentMessage = {
    ...{ id: "bill-answer", role: "assistant", running, ...more },
    timeline: fold(events, running),
  };
  useWorkspace.setState(({ conversations }) => ({
    waiting: [],
    conversations: { bill: { ...conversations.bill, messages: [answer] } },
  }));
  await render(<ChatScreen conversationId="bill" />);
  await act(async () => {});
}

beforeEach(() => {
  jest.useFakeTimers();
  mockLoad.mockReset().mockRejectedValue(new Error("Nobody answers"));
  startI18n();
  useSession.setState({ user: { id: "u1" } as never });
  showSample();
  useWorkspace.setState({ open: async () => {}, face: () => () => {} });
});
afterEach(() => jest.useRealTimers());

it("keeps the steps and the report of a research inside its card", () => {
  expect(kinds([...tool("t"), say("Hi")])).toEqual(["thinking", "content"]);
  expect(
    kinds([...tool("t"), PROGRESS, present("a", PATH), REPORT, present("b", "/x/b.csv")]),
  ).toEqual(["research", "artifact"]);
});

it("names the site a sentence comes from, and drops a mark nobody knows", () => {
  const registry = new Map(Object.entries(fold([SOURCES]).sources ?? {}));
  expect(cited("Cheaper [src:3fa2c1,9b02e4]. Bigger [src:aaaaaa].", registry)).toBe(
    "Cheaper [nature.com\u00a0+1](source:3fa2c1,9b02e4). Bigger.",
  );
});

it("counts the sources under the answer and opens them", async () => {
  await show([SOURCES, say("Cheaper [src:3fa2c1].")]);
  await fireEvent.press(screen.getByText("1 source"));
  expect(screen.getByText("Solar cells")).toBeTruthy();
  expect(screen.getByText("Also read")).toBeTruthy();
  expect(screen.getByText("The directive")).toBeTruthy();
});

it("says what a research is doing, and opens its questions", async () => {
  await show([PROGRESS], { running: true });
  await fireEvent.press(screen.getByLabelText("Solar in cities, Reading nature.com…"));
  expect(screen.getByText("What does it cost?")).toBeTruthy();
});

it("opens the report to be read, as it is now", async () => {
  mockLoad.mockResolvedValue({ content: "# Costs\n\nLess every year." });
  await show([PROGRESS, REPORT]);
  await fireEvent.press(screen.getByText("Solar in cities"));
  await act(async () => {});
  expect(mockLoad.mock.lastCall[0]).toContain(
    `/u1/bill/documents/latest?messageId=bill-answer&path=${encodeURIComponent(PATH)}`,
  );
  expect(screen.getByText("Less every year.")).toBeTruthy();
});

it("waits for a file until the platform has it", async () => {
  await show([present("a", "/conversation/output/a.csv")], { running: true });
  expect(screen.getByLabelText("File a, Being prepared")).toBeTruthy();
});
