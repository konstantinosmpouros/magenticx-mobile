/** What came of a tool: which steps open, what is in them, and that nobody is ever shown raw data. */
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { createTimeline, finalizeTimeline, reduceTimelineEvents } from "@/core";
import { LookPanel } from "@/features/chat/components/looks/LookPanel";
import { Steps } from "@/features/chat/components/Steps";
import { ServerNames } from "@/features/chat/hooks/useServers";
import { AnswerPlace, useLooks } from "@/features/chat/look";
import { shapeOf } from "@/features/chat/shape";
import { startI18n } from "@/shared/i18n";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useIsFocused: () => true,
}));

type Call = { name: string; args?: object; result?: string; error?: boolean; truncated?: boolean };
const events = (calls: (Call | string)[]): Record<string, unknown>[] => [
  { type: "THINKING_START" },
  ...calls.flatMap((call, index): Record<string, unknown>[] => {
    if (typeof call === "string") return [{ type: "THINKING_TEXT_MESSAGE_CONTENT", delta: call }];
    const { name, args = {}, result = "", ...more } = call;
    const about = { toolCallId: `${name}-${index}` };
    return [
      { type: "TOOL_CALL_START", toolCallName: name, ...about },
      { type: "TOOL_CALL_ARGS", delta: JSON.stringify(args), ...about },
      { type: "TOOL_CALL_END", ...about },
      { type: "TOOL_CALL_RESULT", content: result, ...about, ...more },
    ];
  }),
  { type: "THINKING_END" },
];
const SERVERS: Record<string, string> = { search_repositories: "GitHub", get_me: "GitHub" };

const ORIGIN = { logo: null, site: null, readOnly: false, destructive: false };

function Around({ children }: { children: ReactNode }) {
  const looks = useLooks();
  return (
    <ServerNames
      value={(tool) =>
        SERVERS[tool] ? { ...ORIGIN, site: "github.com", serverName: SERVERS[tool], tool } : null
      }
    >
      <AnswerPlace value={{ conversationId: "c", messageId: "", made: [], look: looks.look }}>
        {children}
        <LookPanel looks={looks} conversationId="c" messages={[]} />
      </AnswerPlace>
    </ServerNames>
  );
}

async function show(...calls: (Call | string)[]) {
  const timeline = finalizeTimeline(
    reduceTimelineEvents(createTimeline(), events(calls)),
    "completed",
  );
  const block = timeline.blocks.find((one) => one.kind === "thinking");
  if (!block) throw new Error("No steps");
  await render(
    <Around>
      <Steps block={block} going={false} open />
    </Around>,
  );
}
const opens = (label: string) =>
  screen.getByLabelText(label).props.accessibilityState?.disabled !== true &&
  screen.getByLabelText(label).props.accessibilityRole === "button";

beforeAll(startI18n);

it("opens a step only when there is more to it than its line", async () => {
  await show(
    {
      name: "grep",
      args: { pattern: "FIXME", path: "/conversation/output" },
      result: "No matches found",
    },
    { name: "ls", args: { path: "/conversation/output" }, result: "[]" },
    { name: "ls", args: { path: "/conversation/input" }, result: "['/conversation/input/a.csv']" },
    {
      ...{ name: "write_file", args: { file_path: "/skills/x/SKILL.md", content: "x" } },
      ...{ result: "Error: File '/skills/x/SKILL.md' not found", error: true },
    },
  );
  expect(opens('Search "FIXME" in conversation/output, found nothing')).toBe(false);
  expect(opens("List conversation/output, empty")).toBe(false);
  expect(opens("Couldn't write SKILL.md, file not found")).toBe(false);
  await fireEvent.press(screen.getByText("List conversation/input"));
  expect(screen.getByText("a.csv")).toBeTruthy();
});

it("opens a thought under itself", async () => {
  await show("**Reading the file**\n\nThe totals are in the last row.");
  expect(screen.queryByText("The totals are in the last row.")).toBeNull();
  await fireEvent.press(screen.getByText("Reading the file"));
  expect(screen.getByText("The totals are in the last row.")).toBeTruthy();
  expect(screen.queryByLabelText("Close")).toBeNull();
});

it("says why a change did not happen, and what it would have been", async () => {
  await show({
    ...{ name: "edit_file", error: true },
    args: { file_path: "/conversation/output/utils.py", old_string: "a = 1", new_string: "a = 2" },
    result: "Error: String not found in file: 'a = 1'",
  });
  await fireEvent.press(screen.getByText("Couldn't edit utils.py"));
  expect(screen.getByText("Nothing changed")).toBeTruthy();
  expect(screen.getByText("a = 1")).toBeTruthy();
  expect(screen.getByText("a = 2")).toBeTruthy();
});

it("says that a command failed", async () => {
  await show({
    ...{ name: "execute", args: { command: "pytest -q", description: "run the tests" } },
    result: "1 failed\n[Command failed with exit code 1]",
  });
  await fireEvent.press(screen.getByLabelText("Run the tests, Failed, with code 1"));
  expect(screen.getByText("pytest -q")).toBeTruthy();
  expect(screen.getByText("1 failed")).toBeTruthy();
});

it("draws what a server's tool brought, page by page, without its raw data", async () => {
  const items = [
    ...[1, 2].map((n) => ({
      ...{ id: n, full_name: `acme/repo-${n}`, description: `Number ${n}`, stargazers_count: n },
      ...{ html_url: `https://github.com/acme/repo-${n}`, owner: { login: "acme", type: "User" } },
    })),
  ];
  const result = JSON.stringify({ total_count: 7459, items });
  await show({ name: "search_repositories", args: { query: "mcp" }, result });
  await fireEvent.press(screen.getByText("Search repositories"));
  expect(screen.getByText("GitHub")).toBeTruthy();
  expect(screen.getByText("2 results")).toBeTruthy();
  expect(screen.getByText("The server has 7,459 in all. The agent got the first 2.")).toBeTruthy();
  await fireEvent.press(screen.getByText("acme/repo-1"));
  expect(screen.getByText("Open the page")).toBeTruthy();
  expect(screen.queryByText(/[{}]|"items"/)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Back"));
  expect(screen.getByText("acme/repo-2")).toBeTruthy();
});

it("keeps on the line what a server said in one sentence, or that it wants attention", async () => {
  await show(
    { name: "acme__move", result: "Issue PLAT-412 moved." },
    { name: "acme__find", result: '{"events":[],"total":0}' },
    { name: "get_me", result: "Tool 'get_me' failed: 401 Unauthorized", error: true },
  );
  expect(opens("Move, Acme, Issue PLAT-412 moved.")).toBe(false);
  expect(opens("Find, Acme, found nothing")).toBe(false);
  expect(opens("Get me, GitHub, needs to be connected again")).toBe(false);
});

it("carries the logo of the server a tool is from, unless it failed", async () => {
  // Nobody is signed in here, so the first letter of its site stands for the picture.
  await show(
    { name: "search_repositories", result: "[]" },
    { name: "acme__move", result: "Done." },
  );
  expect(screen.getAllByText("G")).toHaveLength(1);
  await screen.unmount();
  await show({ name: "get_me", result: "Tool 'get_me' failed: 401", error: true });
  expect(screen.queryByText("G")).toBeNull();
});

it("knows what an answer is, whoever gave it", () => {
  const kind = (value: unknown) => shapeOf(JSON.stringify(value)).shape.kind;
  expect(kind({ data: { issues: { edges: [{ node: { id: 1, title: "A" } }] } } })).toBe("list");
  expect(kind({ columns: ["a", "b"], rows: [[1, 2]] })).toBe("table");
  expect(kind({ error: { message: "Nope" } })).toBe("wrong");
  expect(kind({ results: [], count: 0 })).toBe("nothing");
  expect(kind(["a", "b"])).toBe("values");
  expect(kind([{ type: "text", text: "Hello" }])).toBe("text");
  // Cut in the middle: what did arrive still counts.
  const cut = shapeOf('{"items":[{"title":"A","n":1},{"title":"B","n":2},{"tit', true);
  expect(cut).toMatchObject({ cut: true, shape: { kind: "list", list: { items: [{}, {}] } } });
});

describe("the tools an agent looks up for itself", () => {
  const found = (...rows: [string, string, number, boolean?][]) =>
    JSON.stringify({
      found: rows.map(([id, title, tools, builtin = false]) => ({ id, title, tools, builtin })),
    });

  it("says what one service has, with nothing to open", async () => {
    await show({
      ...{ name: "discover_tools", args: { source: "gmail" } },
      result: found(["gmail", "Gmail", 29]),
    });
    expect(opens("See what Gmail offers, 29 tools")).toBe(false);
  });

  it("calls the service by its name when only its address was asked for", async () => {
    await show(
      { name: "discover_tools", args: { words: "docs" }, result: found(["exa", "Exa", 2]) },
      {
        ...{ name: "discover_tools", args: { source: "deepwiki" } },
        result: found(["deepwiki", "DeepWiki", 3]),
      },
    );
    expect(screen.queryByText(/Deepwiki/)).toBeNull();
    expect(screen.getAllByText(/See.what.DeepWiki.offers/)).toHaveLength(1);
  });

  it("opens to where it looked, when that is more than one place", async () => {
    await show({
      ...{ name: "discover_tools", args: { words: "send" } },
      result: found(["gmail", "Gmail", 29], ["charts", "charts", 1, true]),
    });
    const label = "Look for tools: “send”, 30 tools";
    expect(opens(label)).toBe(true);
    await fireEvent.press(screen.getByLabelText(label));
    screen.getByText("Gmail");
    screen.getByText("Charts");
    screen.getByText("1 tool");
  });

  it("names the tools it got ready in words", async () => {
    await show({
      name: "load_tools",
      args: { names: ["search_repositories", "gmail__search_threads"] },
    });
    expect(opens("Load 2 tools, Search repositories, Search threads")).toBe(false);
    expect(screen.queryByText(/__|_repositories/)).toBeNull();
  });

  it("reads the guide by its page, and opens what is set up", async () => {
    await show(
      { name: "user_guide", args: { page: "guide/agent-tools" }, result: "# Agent tools" },
      { name: "user_setup", result: "- Two agents" },
    );
    expect(opens("Read the user guide: Agent tools")).toBe(false);
    expect(opens("Look at what you have set up")).toBe(true);
  });
});
