/** What the next message is for: a command, or going on with a research. */
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";

import { transformConversationDetail } from "@/core/platform/shared/lib/consts/transforms/conversation";
import { AttachSheet } from "@/features/attachments/components/AttachSheet";
import { forgetCommand, useAim, useDraftCommand } from "@/shared/commands";
import { startI18n } from "@/shared/i18n";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);

const NOW = "2026-12-22T10:00:00Z";
const command = (name: string, kind: string, more = {}) => ({
  ...{ name, kind, description: `About ${name}`, source: "builtin", available: true },
  ...more,
});
const LIST = [
  command("research", "agent"),
  command("deep-research", "agent", { available: false, unavailableCode: "web_search" }),
  command("workflow", "agent"),
  command("explain", "prompt"),
  command("my-way", "prompt", { source: "skill" }),
  command("btw", "action", { argumentHint: "[your question]" }),
  command("compact", "action"),
];
const message = (id: string, sender: string, more = {}) => ({
  ...{ id, sender, content: id, created_at: NOW, updated_at: NOW, attachments: [], rawEvents: [] },
  ...more,
});
const REPORT = {
  ...{ type: "CUSTOM", name: "RESEARCH_REPORT" },
  value: { researchId: "r", title: "Solar", documentPath: "/reports/solar.md", mode: "research" },
};

/** A conversation whose last answer is a research. */
function researched() {
  const agent = { id: "a1", name: "Omni", description: "", icon: "bot", isActive: true };
  const detail = transformConversationDetail({
    ...{ id: "c1", title: "Solar", agent, isPrivate: false, created_at: NOW, updated_at: NOW },
    messages: [
      message("ask", "user", { command: { name: "research" } }),
      message("report", "ai", { parentMessageId: "ask", agentId: "deep", rawEvents: [REPORT] }),
    ],
  });
  useWorkspace.setState({
    conversations: {
      c1: {
        ...{ id: "c1", state: "ready", saved: true, agent: { id: "a1", name: "Omni" } },
        tree: detail.messages ?? [],
        messages: [{ id: "report", role: "assistant", running: false, timeline: null as never }],
      },
    },
  });
}

beforeAll(() => startI18n());
beforeEach(async () => {
  platform.reset({ "/commands/u1/a1": () => ({ commands: LIST }) });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  forgetCommand();
  useWorkspace.setState({ agent: "a1" });
});

const aimed = async (id?: string, offered = 5) => {
  const { result } = await renderHook(() => useAim(id));
  await waitFor(() => expect(result.current.commands).toHaveLength(offered));
  return result;
};

it("has the ones used most outside, and every one of them as it is written behind Commands", async () => {
  researched();
  useWorkspace.setState({ front: "c1" });
  await act(async () => usePanels.getState().openSheet("attach"));
  await render(<AttachSheet />);
  for (const name of ["Ask on the side", "Research", "Deep research", "Workflow"])
    expect(await screen.findByText(name)).toBeTruthy();
  await fireEvent.press(screen.getByText("Commands"));
  const written = screen.getAllByText(/^\//).map(({ props }) => props.children);
  expect(written).toEqual([
    ...["/btw", "/explain", "/my-way", "/research", "/workflow"],
    // It cannot run now, and says why.
    "/deep-research",
  ]);
  await fireEvent.press(screen.getByText("/workflow"));
  expect(useDraftCommand.getState().chosen?.name).toBe("workflow");
});

it("offers what goes with a message, not the web's own actions", async () => {
  const now = await aimed();
  expect(now.current.commands.map(({ name }) => name)).not.toContain("compact");
  expect(now.current.aim).toBeNull();
  expect(now.current.direct("Hello")).toEqual({ text: "Hello" });
});

it("sends the chosen command with the words, and leaves it on a second touch", async () => {
  const now = await aimed();
  await act(async () => now.current.toggle({ name: "research", kind: "agent" }));
  expect(now.current.aim).toMatchObject({ label: "Research", icon: "find" });
  // A question has to be asked.
  expect(useDraftCommand.getState().chosen?.alone).toBe(false);
  expect(now.current.direct("Solar")).toEqual({ text: "Solar", command: "research" });
  await act(async () => now.current.toggle({ name: "research", kind: "agent" }));
  expect(now.current.aim).toBeNull();
});

it("reads a command that was written, and only one the agent has", async () => {
  const now = await aimed();
  expect(now.current.direct("please /explain\nthis loop")).toEqual({
    ...{ text: "please this loop", command: "explain" },
  });
  expect(now.current.direct("/deep-research x")).toEqual({ text: "/deep-research x" });
  expect(now.current.direct("a/explain")).toEqual({ text: "a/explain" });
});

it("goes on with the research of the last answer, until the person leaves it", async () => {
  researched();
  const now = await aimed("c1", 6);
  expect(now.current.aim).toMatchObject({
    ...{ command: "research", placeholder: "Ask for changes" },
  });
  expect(now.current.direct("Shorter")).toEqual({ text: "Shorter", to: "deep" });
  await act(async () => now.current.aim?.leave());
  expect(now.current.aim).toBeNull();
  expect(now.current.direct("Thanks")).toEqual({ text: "Thanks" });
  // Chosen again, it is the same research and not a new one.
  await act(async () => now.current.toggle({ name: "research", kind: "agent" }));
  expect(now.current.direct("Shorter")).toEqual({ text: "Shorter", to: "deep" });
});

it("asks on the side only where there is a conversation", async () => {
  const home = await aimed();
  expect(home.current.commands.map(({ name }) => name)).not.toContain("btw");
  expect(home.current.direct("/btw why")).toEqual({ text: "/btw why" });

  researched();
  const now = await aimed("c1", 6);
  expect(now.current.direct("/btw why")).toEqual({ text: "why", command: "btw" });
  await act(async () => now.current.toggle({ name: "btw", kind: "action" }));
  expect(now.current.aim).toMatchObject({ label: "On the side", icon: "commentReply" });
  expect(now.current.direct("why")).toEqual({ text: "why", command: "btw" });
});
