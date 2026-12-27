/** What the agent says beside a conversation, over the bar: where it was left. */
import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { View } from "react-native";

import { transformConversationDetail } from "@/core/platform/shared/lib/consts/transforms/conversation";
import { ago } from "@/features/chat/ago";
import { ChatDock } from "@/features/chat/components/ChatDock";
import { startI18n } from "@/shared/i18n";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { useWorkspace, type Conversation } from "@/shared/workspace";

import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useIsFocused: () => true,
}));

const DAY = 24 * 60 * 60 * 1000;
const RECAP = "/conversations/u1/c1/recap";
const asked = (path: string) => platform.calls.filter((call) => call.path === path);

/** A conversation whose last answer is this old. */
function talk(
  ids: string[],
  daysOld = 0,
  more: Partial<Conversation> = {},
  recap: string | null | undefined = undefined,
) {
  const at = new Date(Date.now() - daysOld * DAY).toISOString();
  const agent = { id: "a1", name: "Omni", description: "", icon: "bot", isActive: true };
  const detail = transformConversationDetail({
    ...{ id: "c1", title: "Solar", agent, isPrivate: false, created_at: at, updated_at: at },
    messages: ids.map((id, index) => ({
      ...{ id, sender: "ai", content: id, attachments: [], rawEvents: [] },
      ...{ created_at: at, updated_at: at, parentMessageId: ids[index - 1] },
      ...{ recap: index === ids.length - 1 ? recap : null },
    })),
  });
  const conversation: Conversation = {
    ...{ id: "c1", state: "ready", saved: true, agent: { id: "a1", name: "Omni" } },
    tree: detail.messages ?? [],
    messages: ids.map((id) => ({
      ...{ id, role: "assistant", running: false, timeline: null as never },
    })),
    ...more,
  };
  useWorkspace.setState({ conversations: { c1: conversation }, recaps: {} });
}

/** What the dock was told to draw over its bar. */
function Over() {
  const above = useDockStore(({ config }) => config?.above);
  return above ? <View testID="over">{above.content}</View> : null;
}
const show = () =>
  render(
    <>
      <ChatDock
        conversationId="c1"
        agentId="a1"
        answering={false}
        question={undefined}
        mood="idle"
        aim={null}
        direct={(text) => ({ text })}
        editing={null}
        onEditing={jest.fn()}
        onSent={jest.fn()}
      />
      <Over />
    </>,
  );
beforeAll(() => startI18n());
beforeEach(async () => {
  platform.reset({});
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  talk(["m1", "m2"]);
});

describe("where it was left", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const stay = () => act(async () => jest.advanceTimersByTimeAsync(2000));

  it("is said once for an old conversation, and closed for good", async () => {
    platform.answers[RECAP] = () => ({ recap: "You were choosing panels." });
    platform.answers[`${RECAP}/m2`] = () => ({});
    talk(["m1", "m2"], 3);
    await show();
    // Whoever only passes by asks for nothing.
    expect(asked(RECAP)).toHaveLength(0);
    await stay();
    expect(screen.getByText("Where we left off · 3 days ago")).toBeTruthy();
    expect(screen.getByText("You were choosing panels.")).toBeTruthy();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.press(screen.getByRole("button", { name: "Close the summary" }));
    expect(screen.queryByTestId("over")).toBeNull();
    expect(asked(`${RECAP}/m2`)[0].method).toBe("DELETE");
    await stay();
    expect(asked(RECAP)).toHaveLength(1);
  });

  it("shows without asking when it was written before, and stays closed once closed", async () => {
    platform.answers[`${RECAP}/m2`] = () => ({});
    talk(["m1", "m2"], 40, {}, "You were choosing panels.");
    const first = await show();
    await act(async () => jest.advanceTimersByTimeAsync(400));
    expect(screen.getByText("You were choosing panels.")).toBeTruthy();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.press(screen.getByRole("button", { name: "Close the summary" }));
    expect(asked(`${RECAP}/m2`)[0].method).toBe("DELETE");
    // Opened again from what this phone still has, where it is not closed yet.
    await first.unmount();
    await show();
    await stay();
    expect(screen.queryByText("You were choosing panels.")).toBeNull();
    expect(asked(RECAP)).toHaveLength(0);
  });

  it("is asked for once, also when the conversation is opened again", async () => {
    platform.answers[RECAP] = () => ({ recap: "You were choosing panels." });
    talk(["m1", "m2"], 3);
    const first = await show();
    await stay();
    await first.unmount();
    await show();
    await stay();
    expect(screen.getByText("You were choosing panels.")).toBeTruthy();
    expect(asked(RECAP)).toHaveLength(1);
  });

  it("says nothing and asks nothing when it was closed on another device", async () => {
    talk(["m1", "m2"], 3, {}, "");
    await show();
    await stay();
    expect(screen.queryByTestId("over")).toBeNull();
    expect(asked(RECAP)).toHaveLength(0);
  });

  it("gets the room its words need, though the phone measures all of it in one go", async () => {
    platform.answers[RECAP] = () => ({ recap: "You were choosing panels." });
    talk(["m1", "m2"], 3);
    await show();
    await stay();
    const title = screen.getByText("Where we left off · 3 days ago");
    const words = screen.getByText("You were choosing panels.");
    const height = () => useDockStore.getState().config?.above?.height ?? 0;
    // Nothing moves for it until it knows how tall it is.
    expect(height()).toBe(0);
    await act(async () => {
      void fireEvent(title, "layout", { nativeEvent: { layout: { height: 20 } } });
      void fireEvent(words, "contentSizeChange", 300, 100);
    });
    expect(height()).toBeGreaterThanOrEqual(120);
  });

  it.each([
    ["is recent", 0.5, {}],
    ["is private", 3, { private: true }],
  ])("is not asked for when it %s", async (_why, days, more) => {
    talk(["m1", "m2"], days, more);
    await show();
    await stay();
    expect(asked(RECAP)).toHaveLength(0);
  });
});

it("says how long ago in days, months and years", () => {
  const t = ((key: string, { count }: { count: number }) => `${key} ${count}`) as never;
  const now = 1000 * DAY;
  expect(ago(now - 1.5 * DAY, t, now)).toBe("chat.ago.days 1");
  expect(ago(now - 62 * DAY, t, now)).toBe("chat.ago.months 2");
  expect(ago(now - 362 * DAY, t, now)).toBe("chat.ago.months 11");
  expect(ago(now - 800 * DAY, t, now)).toBe("chat.ago.years 2");
});
