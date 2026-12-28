/** Conversations asked on the side of another: begun, listed under it, folded, and left. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import { ChatBar } from "@/features/chat/components/ChatBar";
import { ChatDock } from "@/features/chat/components/ChatDock";
import { ConversationsPanel } from "@/features/conversations/components/ConversationsPanel";
import { DeleteSheet } from "@/features/conversations/components/DeleteSheet";
import { byDay } from "@/features/conversations/search";
import { startI18n } from "@/shared/i18n";
import { usePreferences } from "@/shared/preferences";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { MenuHost } from "@/shared/ui/menu";
import { usePanels } from "@/shared/ui/panels";
import { ToastHost } from "@/shared/ui/toast";
import { archive, remove, unarchive, useWorkspace } from "@/shared/workspace";

import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("expo-router", () => {
  const router = { push: jest.fn(), dismissTo: jest.fn() };
  return { router, useRouter: () => router, useIsFocused: () => true };
});
jest.mock("@/shared/ui/menu/whereIs", () => ({
  whereIs: (_view: unknown, then: (at: object) => void) =>
    then({ x: 0, y: 0, width: 10, height: 10 }),
}));

const NOW = "2026-12-22T10:00:00Z";
const AGENT = { id: "a1", name: "Omni", description: "", icon: "bot", isActive: true };
const summary = (id: string, more = {}) => ({
  ...{ id, title: `Title ${id}`, agent: AGENT, isPrivate: false, created_at: NOW, updated_at: NOW },
  ...more,
});
const under = (id: string, day: number, more = {}) =>
  summary(id, { nestedParentId: "c1", created_at: `2026-12-${day}T10:00:00Z`, ...more });
const message = (id: string, sender: string, parentMessageId?: string) => ({
  ...{ id, sender, content: id, created_at: NOW, updated_at: NOW, attachments: [], rawEvents: [] },
  ...{ parentMessageId, streamingStatus: sender === "ai" ? "completed" : undefined },
});
const TALK = [message("m1", "user"), message("m2", "ai", "m1")];
const START = "/inference/runs/u1/start";
const started = (more = {}) => {
  const messages = [message("q", "user"), message("ai", "ai", "q")];
  const run = {
    ...{ id: "ai", userId: "u1", conversationId: "n9", assistantMessageId: "ai" },
    ...{ status: "completed", parentMessageId: "q", startedAt: NOW, updatedAt: NOW },
    ...{ messagePath: [], rawEvents: [] },
  };
  const about = under("n9", 22, { updated_at: "2026-12-22T11:00:00Z", ...more });
  return { detail: { ...about, messages }, summary: about, run, message: messages[1] };
};

const work = () => useWorkspace.getState();
const ids = () => work().recent.map(({ id }) => id);
const asked = (path: string) => platform.calls.filter((call) => call.path === path);
/** The conversations nobody deleted yet, as the platform lists them. */
let listed: object[];

beforeAll(() => startI18n());
beforeEach(async () => {
  jest.clearAllMocks();
  listed = [
    summary("c2", { updated_at: "2026-12-22T10:30:00Z" }),
    summary("c1", { nested: [under("n2", 21), under("n1", 20)] }),
  ];
  platform.reset({
    "/catalog/agents": () => [AGENT],
    "/conversations/u1/pinned": () => ({ items: [] }),
    "/conversations/u1": () => ({ items: listed }),
    "/conversations/u1/c1": () => ({ ...summary("c1"), messages: TALK }),
    "/conversations/u1/n1": () => ({ ...under("n1", 20), messages: TALK }),
    "/inference/runs/u1": () => [],
    [START]: () => started(),
  });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  usePreferences.setState({ folded: [] });
  usePanels.getState().closeAll();
  work().forget();
  await act(async () => work().load());
});

describe("in the store", () => {
  it("begins one beside a message, and brings its conversation up with it", async () => {
    await work().open("c1");
    const id = work().aside("c1", "m2", "Why south?");
    expect(work().conversations[id]).toMatchObject({ parentId: "c1", agent: { id: "a1" } });
    await act(async () => undefined);
    expect(asked(START)[0].body).toMatchObject({
      ...{ mode: "new", agentId: "a1", nestedIn: { conversationId: "c1", messageId: "m2" } },
      message: { content: "Why south?" },
    });
    expect(work().renamed[id]).toBe("n9");
    expect(work().conversations.n9).toMatchObject({ parentId: "c1", saved: true });
    // The conversation it was asked in stays as it was, and is now the first.
    expect(work().conversations.c1.messages).toHaveLength(2);
    expect(ids().slice(0, 2)).toEqual(["c1", "n9"]);
  });

  it("asks once more from the same place when it did not leave", async () => {
    await work().open("c1");
    platform.answers[START] = () => 500;
    const id = work().aside("c1", "m2", "Why?");
    await act(async () => undefined);
    const [said] = work().conversations[id].messages;
    expect(said).toMatchObject({ problem: "failed" });
    platform.answers[START] = () => started();
    work().resend(id, said.id);
    await act(async () => undefined);
    expect(asked(START)[1].body).toMatchObject({
      nestedIn: { conversationId: "c1", messageId: "m2" },
    });
    expect(work().renamed[id]).toBe("n9");
  });

  it("counts only the conversations of their own when it asks for more", async () => {
    listed = Array.from({ length: 50 }, (_, index) =>
      summary(`c${index}`, index === 0 ? { nested: [under("n1", 20)] } : {}),
    );
    await work().reload();
    expect(work().recent).toHaveLength(51);
    expect(work().more).toBe(true);
    listed = listed.slice(0, 49);
    await work().reload();
    expect(work().more).toBe(false);
  });

  it("takes the ones under it away with a conversation, and brings them back with it", async () => {
    platform.answers["/conversations/u1/c1/archive"] = () => summary("c1", { isArchived: true });
    platform.answers["/conversations/u1/n1/archive"] = () => under("n1", 20, { isArchived: true });
    platform.answers["/conversations/u1/c1/unarchive"] = () => summary("c1");
    await archive("n1");
    expect(ids()).toEqual(["c2", "c1", "n2"]);
    await archive("c1");
    expect(ids()).toEqual(["c2"]);
    await unarchive("c1");
    await act(async () => undefined);
    expect(ids()).toEqual(["c2", "c1", "n2", "n1"]);

    await work().open("n1");
    platform.answers["/conversations/u1/c1"] = () => ({});
    expect(await remove("c1")).toBeUndefined();
    expect(ids()).toEqual(["c2"]);
    expect(work().conversations.n1).toBeUndefined();
  });
});

describe("in the list", () => {
  const lines = (query = "", folded: string[] = []) =>
    byDay(work().recent, query, folded, new Date(NOW))
      .flatMap(({ data }) => data)
      .map(({ item, under: place, open }) => [item.id, place ?? open]);

  it("stands under its conversation, the oldest first", () => {
    expect(lines()).toEqual([
      ["c2", undefined],
      ["c1", true],
      ["n1", "more"],
      ["n2", "last"],
    ]);
  });
  it("is folded away with it, but says what is new", () => {
    work().list(under("n1", 20) as never);
    useWorkspace.setState(({ recent }) => ({
      recent: recent.map((row) => (row.id === "n1" ? { ...row, unread: true } : row)),
    }));
    expect(lines("", ["c1"])).toEqual([
      ["c2", undefined],
      ["c1", false],
    ]);
    const all = byDay(work().recent, "", ["c1"], new Date(NOW)).flatMap(({ data }) => data);
    expect(all.map(({ unread }) => unread)).toEqual([false, true]);
  });
  it("is marked unread and read from its menu, and its row says so", async () => {
    const mark = (how: string) => `/conversations/u1/n1/${how}`;
    platform.answers[mark("unread")] = () => under("n1", 20, { isUnread: true });
    platform.answers[mark("read")] = () => under("n1", 20);
    await render(
      <>
        <ConversationsPanel />
        <MenuHost />
        <ToastHost />
      </>,
    );
    const one = () => screen.getByRole("button", { name: /^Title n1/ });
    const choose = async (name: string) => {
      await fireEvent(one(), "longPress");
      await fireEvent.press(screen.getByRole("menuitem", { name }));
    };
    expect(one()).not.toHaveAccessibleName(/unread/);
    await choose("Mark as unread");
    // The menu closes first.
    await waitFor(() => expect(one()).toHaveAccessibleName(/unread/));
    expect(asked(mark("unread"))).toHaveLength(1);
    await choose("Mark as read");
    await waitFor(() => expect(one()).not.toHaveAccessibleName(/unread/));
    expect(asked(mark("read"))).toHaveLength(1);
  });
  it("is found by itself, also when it is folded", () => {
    expect(lines("n1", ["c1"])).toEqual([["n1", undefined]]);
    expect(lines("title", ["c1"])).toHaveLength(4);
  });

  it("folds with the arrow, remembers it, and unfolds when one of them is opened", async () => {
    await render(<ConversationsPanel />);
    const one = () => screen.queryByRole("button", { name: /^Title n1/ });
    expect(one()).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /^Hide what was asked/ }));
    expect(one()).toBeNull();
    expect(usePreferences.getState().folded).toEqual(["c1"]);
    expect(screen.getByRole("button", { name: /^Show what was asked/ })).toBeCollapsed();
    await act(async () => useWorkspace.setState({ front: "n1" }));
    expect(one()).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /^Title n1/ }));
    expect(router.push).toHaveBeenCalledWith("/chat/n1");
  });
});

describe("in the conversation", () => {
  const dock = (conversationId: string) => (
    <>
      <ChatDock
        {...{ conversationId, agentId: "a1", question: undefined, mood: "idle", aim: null }}
        answering
        direct={(text) => ({ text: text.replace("/btw", "").trim(), command: "btw" })}
        editing={null}
        onEditing={jest.fn()}
        onSent={jest.fn()}
      />
      <ToastHost />
    </>
  );
  const say = (text: string) => useDockStore.getState().config?.composer?.onSend(text, []);

  it("opens the one that was asked, also while an answer is written", async () => {
    await work().open("c1");
    await render(dock("c1"));
    await act(async () => {
      expect(say("/btw Why south?")).toBe(true);
    });
    expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/chat\/local-/));
    expect(asked(START)).toHaveLength(1);
  });

  it("asks nothing on the side of one that is on the side", async () => {
    await work().open("n1");
    await render(dock("n1"));
    await act(async () => {
      expect(say("/btw Why?")).toBe(false);
    });
    expect(screen.getByText(/^You are already on the side/)).toBeTruthy();
    expect(asked(START)).toHaveLength(0);
  });

  it("has the way back over its title, and is not pinned by itself", async () => {
    await work().open("n1");
    await render(
      <>
        <ChatBar conversationId="n1" onFind={jest.fn()} />
        <MenuHost />
      </>,
    );
    expect(screen.getByRole("header", { name: "Title n1" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Back to “Title c1”" }));
    expect(router.dismissTo).toHaveBeenCalledWith("/");
    expect(router.push).toHaveBeenCalledWith("/chat/c1");
    await fireEvent.press(screen.getByRole("button", { name: "Conversation options" }));
    expect(screen.queryByRole("menuitem", { name: "Pin" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Rename" })).toBeTruthy();
  });

  it.each([
    ["one on the side leads to its conversation", "n1", "n1", "/chat/c1"],
    ["a conversation leads home from the ones on its side", "c1", "n1", null],
  ])("when it is deleted, %s", async (_name, gone, front, to) => {
    platform.answers[`/conversations/u1/${gone}`] = () => ({});
    useWorkspace.setState({ front });
    await render(<DeleteSheet />);
    await act(async () => usePanels.getState().openSheet("delete", { conversationId: gone }));
    expect(screen.queryAllByText(/on its side go with it/)).toHaveLength(gone === "c1" ? 1 : 0);
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    expect(router.dismissTo).toHaveBeenCalledWith("/");
    if (to) expect(router.push).toHaveBeenCalledWith(to);
    else expect(router.push).not.toHaveBeenCalled();
  });
});
