/** What an answer holds besides words: what is drawn of it, what each card says, and what it opens. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import {
  applyTaskActivity,
  createTaskTree,
  createTimeline,
  finalizeTimeline,
  hydrateTaskTree,
  reduceTimelineEvents,
} from "@/core";
import { drawnBlocks } from "@/features/chat/answer";
import { ChatScreen } from "@/features/chat/components/ChatScreen";
import { cited } from "@/features/chat/sources";
import { startI18n } from "@/shared/i18n";
import { useSession } from "@/shared/session";
import { useTasks, useWorkspace, type AgentMessage } from "@/shared/workspace";

import { showSample } from "../sample";

const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
}));
const mockLoad = jest.fn();
jest.mock("@/core", () => ({
  ...jest.requireActual("@/core"),
  requestJson: (...asked: unknown[]) => mockLoad(...asked),
}));

const mockStop = jest.fn(async (..._task: string[]) => true);
jest.mock("@/shared/workspace", () => ({
  ...jest.requireActual("@/shared/workspace"),
  stopTask: (...task: string[]) => mockStop(...task),
}));
/** The person's MCP servers. */
let mockServers: object | null = null;
jest.mock("@/shared/servers", () => ({
  ...jest.requireActual("@/shared/servers"),
  useServerList: () => mockServers,
}));
const GITHUB = { servers: [{ id: "g", name: "GitHub", tools: [{ name: "list_commits" }] }] };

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
  mockServers = null;
  startI18n();
  useSession.setState({ user: { id: "u1" } as never });
  showSample();
  useWorkspace.setState({ open: async () => true, face: () => () => {} });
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

/** One call of a tool that took `ms`. */
const call = (name: string, args: object, result: string, ms = 100) => [
  { type: "THINKING_START", timestamp: AT },
  { type: "TOOL_CALL_START", toolCallId: name, toolCallName: name, timestamp: AT },
  { type: "TOOL_CALL_ARGS", toolCallId: name, delta: JSON.stringify(args) },
  { type: "TOOL_CALL_END", toolCallId: name, timestamp: AT },
  { type: "TOOL_CALL_RESULT", toolCallId: name, content: result, timestamp: AT + ms },
  { type: "THINKING_END", timestamp: AT + ms },
];
/** Several calls in one stretch of work. */
const together = (...calls: ReturnType<typeof call>[]) => [
  { type: "THINKING_START", timestamp: AT },
  ...calls.flat().filter(({ type }) => !type.startsWith("THINKING")),
  { type: "THINKING_END", timestamp: AT + 100 },
];
const HOUSE = "Error: File '/conversation/input/house.md' not found";
const WORK = [
  ...call("execute", { command: "pytest -q", description: "run the tests" }, "3 passed", 4000),
  ...call("read_file", { file_path: "/conversation/input/house.md" }, HOUSE, 72_000),
];

it("says how long it worked once it is done, and keeps the steps behind that", async () => {
  await show([...WORK, say("All good.")]);
  expect(screen.queryByText("Run the tests")).toBeNull();
  expect(screen.getByText("All good.")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Worked for 1m 12s · Ran 1 command"));
  // What it did, what came of it, and why it did not work.
  expect(screen.getByLabelText("Run the tests, 4s")).toBeTruthy();
  expect(screen.getByLabelText("Couldn't read house.md, file not found")).toBeTruthy();
  expect(screen.queryByText("pytest -q")).toBeNull();
  await fireEvent.press(screen.getByText("Run the tests"));
  expect(screen.getByText("pytest -q")).toBeTruthy();
  expect(screen.getByText("3 passed")).toBeTruthy();
});

it("does not show the words meant for the agent when a call was cut off", async () => {
  const cut =
    "Tool call start_async_task with id call_1 did not complete - no result was recorded.";
  await show([...call("start_async_task", {}, cut), say("Again.")]);
  await fireEvent.press(screen.getByText(/^Worked/));
  expect(screen.getByLabelText("Start a background task, It was cut off")).toBeTruthy();
});

it("says what it is at while it works, without a time", async () => {
  await show(WORK.slice(0, 4), { running: true });
  expect(screen.getByText("Running\u00a0a\u00a0command…")).toBeTruthy();
  expect(screen.queryByText(/Worked/)).toBeNull();
});

it("leaves a plain answer without a line about work", async () => {
  await show([say("Hello.")]);
  expect(screen.queryByText(/Worked/)).toBeNull();
});

const heard = (sender: "parent" | "subagent", text: string) =>
  custom("TASK_MESSAGE", { message_id: text, task_id: "r1", name: "researcher", sender, text });
/** As the platform's `check_subagent` writes it. */
const SESSION = `Researcher is running. 7 actions so far, 3 of them tool runs.
<session>
[1] received: Three days in Rome.
[2] thought: Let me think.
[3] tool read_file {"file_path": "/rome.md"}
  result: The secret of the file
[4] tool web_search {"query": "day 2"}
  error: timed out
[5] tool list_commits {"repo": "rome"}
  result: (1,234 characters)
[6] said: Nearly there.
</session>`;
const helpers = (...tasks: { id: string; name: string; parent?: string; status?: string }[]) =>
  useTasks.setState({
    trees: {
      bill: hydrateTaskTree(
        createTaskTree("bill"),
        tasks.map(({ id, name, parent = null, status = "running" }) => ({
          ...{ taskId: id, conversationId: "bill", parentTaskId: parent, name, status },
          ...{ startedAt: null, settledAt: null, description: `The work of ${name}` },
        })) as never,
        0,
        AT,
      ),
    },
  });

it("shows what agents say to each other on a line that opens, and leads to the one it names", async () => {
  helpers({ id: "r1", name: "researcher" });
  await show(
    [
      heard("subagent", "June or July?"),
      ...call("message_agent", { to: "r1", message: "July, please." }, "Sent."),
    ],
    { running: true },
  );
  const row = screen.getByLabelText("Message to Researcher, July, please.");
  expect(row).toBeCollapsed();
  await fireEvent.press(row);
  expect(screen.getByText("July, please.")).toBeTruthy();
  expect(screen.getByLabelText("Received message from Researcher, June or July?")).toBeTruthy();
  await fireEvent.press(screen.getAllByText("Researcher")[0]);
  expect(screen.getByText("The work of researcher")).toBeTruthy();
});

it("opens a look into another agent's work to what it did, without its thoughts and results", async () => {
  helpers({ id: "r1", name: "researcher" });
  mockServers = GITHUB;
  await show(call("check_subagent", { task_id: "r1", show: "tools" }, SESSION), { running: true });
  await fireEvent.press(screen.getByLabelText("Checked on Researcher, 4 actions"));
  expect(screen.getByText("Received a message")).toBeTruthy();
  expect(screen.getByText("Read rome.md")).toBeTruthy();
  expect(screen.getByText("Search the web for “day 2”, Failed")).toBeTruthy();
  // A connector's tool by its service and its name in words.
  expect(screen.getByText("GitHub · List commits")).toBeTruthy();
  expect(screen.queryByText(/Let me think|Nearly|secret|characters/)).toBeNull();
});

/** The platform's note over the answer. */
const wokenBy = (more: object) => {
  const notice = { taskId: "r1", name: "researcher", status: "running", durationMs: null };
  const tree = [
    { id: "n1", kind: "task_notification", taskNotice: { ...notice, ...more } },
    { id: "bill-answer", parentMessageId: "n1" },
  ];
  useWorkspace.setState(({ conversations }) => ({
    conversations: { bill: { ...conversations.bill, tree: tree as never } },
  }));
};

it("begins with the message that woke the agent up, and never takes it for an end", async () => {
  helpers({ id: "r1", name: "researcher" });
  wokenBy({ text: "June or July?" });
  await show([say("July is hot.")]);
  expect(screen.getByLabelText("Received message from Researcher, June or July?")).toBeTruthy();
  expect(screen.queryByText(/report|Worked/)).toBeNull();
});

it("begins with the report of the one that finished, in plain words until it is opened", async () => {
  helpers({ id: "r1", name: "researcher", status: "success" });
  wokenBy({ status: "success", text: "## Rome\n\n**July** is [hot](https://a.b)." });
  await show([say("Go in May.")]);
  const row = screen.getByLabelText(/^Received report from Researcher, Rome\s+July is hot\.$/);
  await fireEvent.press(row);
  expect(screen.getByText("Rome")).toBeTruthy();
  await fireEvent.press(screen.getAllByText("Researcher")[0]);
  expect(screen.getByText("The work of researcher")).toBeTruthy();
});

it("says on a line alone that one failed, was stopped, or left no report", async () => {
  helpers({ id: "r1", name: "researcher", status: "success" });
  const ended = (task_id: string, status: string, name: string) =>
    custom("TASK_SETTLED_INLINE", { task_id, name, status });
  await show(
    [
      ended("a", "error", "writer"),
      ended("b", "cancelled", "critic"),
      ended("r1", "success", "researcher"),
    ],
    { running: true },
  );
  expect(screen.getByLabelText("Writer failed")).toBeTruthy();
  expect(screen.getByLabelText("Critic was stopped")).toBeTruthy();
  expect(screen.getByLabelText("Received report from Researcher")).toBeTruthy();
});

it("says on a sub-agent's card what it does now, and stops it from there", async () => {
  helpers({ id: "r1", name: "researcher" });
  mockServers = GITHUB;
  const does = (activity: Parameters<typeof applyTaskActivity>[2]) =>
    act(async () =>
      useTasks.setState(({ trees }) => ({
        trees: { bill: applyTaskActivity(trees.bill, "r1", activity) },
      })),
    );
  const launched = { task_id: "r1", name: "researcher", description: "Find a month" };
  await show([custom("TASK_LAUNCHED", { ...launched, action: "start" })], { running: true });
  // Until its first action it is known by what it was asked.
  expect(screen.getByLabelText("Researcher, Find a month")).toBeTruthy();
  await does({ kind: "tool", name: "list_commits", args: {} });
  expect(screen.getByLabelText("Researcher, Using GitHub · List commits")).toBeTruthy();
  await does({ kind: "writing" });
  expect(screen.getByLabelText("Researcher, Typing")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Stop Researcher"));
  expect(mockStop).toHaveBeenCalledWith("bill", "r1");
});

it("leaves an agreed start to the card of the one that started, and keeps a refused one", async () => {
  const starts = (id: string, decision: string, ...names: string[]) => [
    { type: "THINKING_START", timestamp: AT },
    custom("HITL_INTERRUPT", {
      thread_id: "t",
      interrupt: {
        id,
        value: {
          action_requests: names.map((name) => ({
            name,
            args: { agent_name: "researcher", description: "Rome", command: "ls" },
          })),
        },
      },
    }),
    custom("BRIDGE_HITL_RESOLVED", { interrupt_id: id, decision, reason: null, decisions: null }),
    { type: "THINKING_END", timestamp: AT },
  ];
  expect(kinds(starts("a", "approve", "start_async_task"))).toEqual([]);
  expect(kinds(starts("b", "reject", "start_async_task"))).toEqual(["thinking"]);
  const why = "User rejected the tool call for `start_async_task` with reason: No.";
  const [begin, ...refused] = starts("d", "reject", "start_async_task");
  const attempt = call("start_async_task", { agent_name: "researcher" }, why);
  await show([begin, ...attempt.slice(1, -1), ...refused, say("As you wish.")]);
  await fireEvent.press(screen.getByText(/^Worked/));
  expect(screen.getAllByLabelText(/declined/)).toHaveLength(1);
  expect(screen.queryByText(/start_async_task/)).toBeNull();
  await screen.unmount();
  await show([...starts("c", "approve", "start_async_task", "execute"), say("Done.")]);
  await fireEvent.press(screen.getByText(/^Worked/));
  expect(screen.getByLabelText("Run a shell command, You approved")).toBeTruthy();
});

/** A conversation the agent began, as the list has it. */
const began = (more: object) =>
  useWorkspace.setState(({ recent }) => ({
    recent: [
      { ...recent[0], id: "rome", title: "Rome in July", running: false, ...more },
      ...recent.filter(({ id }) => id !== "rome"),
    ],
  }));
const START = call(
  "start_conversation",
  { title: "Rome", message: "Plan it." },
  JSON.stringify({ status: "started", conversation_id: "rome", title: "Rome" }),
);

it("keeps a conversation it began in view, says where it stands, and opens it", async () => {
  began({ running: true });
  await show([...START, say("It is on its way.")]);
  expect(screen.getByText("It is on its way.")).toBeTruthy();
  const row = () => screen.getByLabelText(/^New conversation, Rome in July/);
  expect(row()).toHaveAccessibleName("New conversation, Rome in July, Working");
  await act(async () =>
    useWorkspace.setState({ waiting: [{ id: "w", conversationId: "rome" } as never] }),
  );
  expect(row()).toHaveAccessibleName("New conversation, Rome in July, Waiting for you");
  await act(async () => {
    useWorkspace.setState({ waiting: [] });
    began({});
  });
  expect(row()).toHaveAccessibleName("New conversation, Rome in July, Finished");
  await fireEvent.press(row());
  expect(mockRouter.push).toHaveBeenCalledWith("/chat/rome");
  // Put away, or deleted: nobody knows where it stands.
  await act(async () => useWorkspace.setState({ recent: [] }));
  expect(screen.getByLabelText("New conversation, Rome")).toBeTruthy();
});

it("goes on under the end of a conversation it had begun", async () => {
  began({});
  const notice = { taskId: "rome", name: "Rome", status: "success", durationMs: null };
  const tree = [
    { id: "n1", kind: "task_notification", taskNotice: { ...notice, conversationId: "rome" } },
    { id: "bill-answer", parentMessageId: "n1" },
  ];
  useWorkspace.setState(({ conversations }) => ({
    conversations: { bill: { ...conversations.bill, tree: tree as never } },
  }));
  await show([say("July is hot.")]);
  await fireEvent.press(screen.getByLabelText("Rome in July, Finished"));
  expect(mockRouter.push).toHaveBeenCalledWith("/chat/rome");
});

it("says which conversations it tidied, and which it left alone", async () => {
  const conversations = [
    { id: "a", title: "Old", new_title: "New" },
    { id: "b", title: "Other", new_title: "Another" },
  ];
  await show([
    ...call(
      "rename_conversations",
      { conversations },
      JSON.stringify({
        status: "done",
        done: [{ id: "a", title: "New", was: "Old" }],
        skipped: [{ id: "b", title: "Other", reason: "it has another title now" }],
      }),
    ),
    say("Done."),
  ]);
  await fireEvent.press(screen.getByText(/^Worked/));
  await fireEvent.press(screen.getByLabelText("Rename 2 conversations, 1 of 2"));
  for (const words of ["New", "Old", "Left as they were", "it has another title now"])
    expect(screen.getByText(words)).toBeTruthy();
});

it("tells the end only of a sub-agent the agent itself started", async () => {
  helpers(
    { id: "r1", name: "researcher", status: "success" },
    { id: "c1", name: "checker", parent: "r1", status: "success" },
  );
  const ended = (id: string, name: string) =>
    custom("TASK_SETTLED_INLINE", { task_id: id, name, status: "success" });
  await show([ended("r1", "researcher"), ended("c1", "checker")], { running: true });
  expect(screen.getByLabelText("Received report from Researcher")).toBeTruthy();
  expect(screen.queryByLabelText(/Checker/)).toBeNull();
});

it("counts what was done, and reads an old conversation's names the same", async () => {
  await show([
    ...together(
      call("read_file", { file_path: "/a.md" }, "a"),
      call("web_search", { query: "Rome" }, "found"),
      call("update_async_task", { task_id: "r1", message: "July" }, "Updated"),
    ),
    say("Done."),
  ]);
  await fireEvent.press(
    screen.getByRole("button", {
      name: "Worked for <1s · Read 1 file, searched the web, messaged 1 agent",
    }),
  );
  // The panel says it once, over its steps.
  expect(screen.getByText("Read 1 file, searched the web, messaged 1 agent")).toBeTruthy();
  expect(screen.getByLabelText(/^Update a background task/)).toBeTruthy();
});

it("keeps all the agent wrote in view, and folds each stretch of work between for itself", async () => {
  await show([
    ...together(
      call("read_file", { file_path: "/a.md" }, "a"),
      call("web_search", { query: "Rome" }, "found"),
    ),
    say("Now the numbers."),
    ...together(
      call("execute", { command: "ls", description: "count them" }, "3"),
      call("render_chart", { title: "Swans" }, "drawn"),
    ),
    say("Done."),
  ]);
  expect(screen.getByText("Now the numbers.")).toBeTruthy();
  expect(screen.getByLabelText("Worked for <1s · Ran 1 command, drew 1 chart")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Worked for <1s · Read 1 file, searched the web"));
  expect(screen.getByLabelText(/^Read a\.md/)).toBeTruthy();
  expect(screen.queryByText("Count them")).toBeNull();
});

it("says of nothing but thoughts how long it thought", async () => {
  await show([
    { type: "THINKING_START", timestamp: AT },
    { type: "THINKING_TEXT_MESSAGE_START", timestamp: AT },
    { type: "THINKING_TEXT_MESSAGE_CONTENT", delta: "Which month?", timestamp: AT },
    { type: "THINKING_TEXT_MESSAGE_END", timestamp: AT + 4000 },
    { type: "THINKING_END", timestamp: AT + 4000 },
    say("July."),
  ]);
  expect(screen.getByLabelText("Thought for 4s")).toBeTruthy();
  expect(screen.queryByText(/Worked/)).toBeNull();
});

it("keeps every sub-agent and every report in view, and folds only what it did itself", async () => {
  helpers(
    { id: "r1", name: "researcher", status: "success" },
    { id: "r2", name: "writer", status: "success" },
  );
  const launched = (task_id: string, name: string) =>
    custom("TASK_LAUNCHED", { task_id, name, description: "Rome", action: "start" });
  const ended = (task_id: string, name: string) =>
    custom("TASK_SETTLED_INLINE", { task_id, name, status: "success", text: "hello" });
  await show([
    ...call("read_file", { file_path: "/a.md" }, "a"),
    ...[launched("r1", "researcher"), launched("r2", "writer"), say("Both are on it.")],
    ...[ended("r1", "researcher"), ended("r2", "writer"), say("Both are back.")],
  ]);
  expect(screen.getByText("Both are on it.")).toBeTruthy();
  expect(screen.getByLabelText("Received report from Researcher, hello")).toBeTruthy();
  expect(screen.getByLabelText("Received report from Writer, hello")).toBeTruthy();
  expect(screen.getByLabelText("Researcher, Done")).toBeTruthy();
  expect(screen.getByLabelText("Writer, Done")).toBeTruthy();
  expect(screen.getAllByText(/Worked/)).toHaveLength(1);
  expect(screen.queryByLabelText(/agents/)).toBeNull();
});

it("leaves the time it waited for the person out of each stretch", async () => {
  const asks = (id: string, from: number) => [
    { type: "THINKING_START", timestamp: from },
    { type: "TOOL_CALL_START", toolCallId: id, toolCallName: "execute", timestamp: from },
    { type: "TOOL_CALL_END", toolCallId: id, timestamp: from },
    {
      ...custom("HITL_INTERRUPT", {
        thread_id: "t",
        interrupt: { id: `i${id}`, value: { action_requests: [{ name: "execute", args: {} }] } },
      }),
      timestamp: from,
    },
    {
      ...custom("BRIDGE_HITL_RESOLVED", {
        ...{ interrupt_id: `i${id}`, decision: "approve", reason: null, decisions: null },
      }),
      timestamp: from + 60_000,
    },
    { type: "TOOL_CALL_START", toolCallId: id, toolCallName: "execute", timestamp: from + 60_000 },
    { type: "TOOL_CALL_END", toolCallId: id, timestamp: from + 60_000 },
    { type: "TOOL_CALL_RESULT", toolCallId: id, content: "ok", timestamp: from + 63_000 },
    { type: "THINKING_END", timestamp: from + 63_000 },
  ];
  await show([...asks("a", AT), say("One."), ...asks("b", AT + 70_000), say("Two.")]);
  expect(screen.getAllByLabelText("Worked for 3s · Ran 1 command")).toHaveLength(2);
});

it("opens each sub-agent as itself, three deep, under the names of those above it", async () => {
  const task = (id: string, name: string, parent: string | null) => ({
    ...{ taskId: id, conversationId: "bill", parentTaskId: parent, name, status: "success" },
    ...{ startedAt: null, settledAt: null, description: "Test the chain." },
    ...{ resultPreview: `The ${name}'s words.` },
  });
  const tree = hydrateTaskTree(
    createTaskTree("bill"),
    [
      task("t1", "coordinator", null),
      task("t2", "analyst", "t1"),
      task("t3", "checker", "t2"),
    ] as never,
    0,
    AT,
  );
  useTasks.setState({ trees: { bill: tree } });
  await show([
    custom("TASK_LAUNCHED", { task_id: "t1", name: "coordinator", description: "Test the chain." }),
    say("Done."),
  ]);
  await fireEvent.press(screen.getByText("Coordinator"));
  expect(screen.getByText("The coordinator's words.")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Analyst, Done"));
  expect(screen.getByText("The analyst's words.")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Checker, Done"));
  expect(screen.getByText("The checker's words.")).toBeTruthy();
  expect(screen.getByText("Coordinator › Analyst")).toBeTruthy();
  expect(screen.queryByText("The analyst's words.")).toBeNull();
});
