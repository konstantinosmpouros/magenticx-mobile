/** What the agent says beside a conversation, over the bar: a question on the side, and where it was left. */
import { act, render, screen, userEvent } from "@testing-library/react-native";
import { View } from "react-native";

import { transformConversationDetail } from "@/core/platform/shared/lib/consts/transforms/conversation";
import { ago } from "@/features/chat/ago";
import { ChatDock } from "@/features/chat/components/ChatDock";
import { startI18n } from "@/shared/i18n";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useDockStore } from "@/shared/ui/dock/dockStore";
import { useWorkspace, type Conversation } from "@/shared/workspace";

import { answer, platform, Refusal } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useIsFocused: () => true,
}));

const DAY = 24 * 60 * 60 * 1000;
const SIDE = "/conversations/u1/c1/side-question";
const RECAP = "/conversations/u1/c1/recap";
const asked = (path: string) => platform.calls.filter((call) => call.path === path);

/** A conversation whose last answer is this old. */
function talk(ids: string[], daysOld = 0, more: Partial<Conversation> = {}) {
  const at = new Date(Date.now() - daysOld * DAY).toISOString();
  const agent = { id: "a1", name: "Omni", description: "", icon: "bot", isActive: true };
  const detail = transformConversationDetail({
    ...{ id: "c1", title: "Solar", agent, isPrivate: false, created_at: at, updated_at: at },
    messages: ids.map((id, index) => ({
      ...{ id, sender: "ai", content: id, attachments: [], rawEvents: [] },
      ...{ created_at: at, updated_at: at, parentMessageId: ids[index - 1] },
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
  useWorkspace.setState({ conversations: { c1: conversation } });
}

/** What the dock was told to draw over its bar. */
function Over() {
  const above = useDockStore(({ config }) => config?.above);
  return above ? <View testID="over">{above.content}</View> : null;
}
const show = (answering = false) =>
  render(
    <>
      <ChatDock
        conversationId="c1"
        agentId="a1"
        answering={answering}
        question={undefined}
        mood="idle"
        aim={null}
        direct={(text) =>
          text.startsWith("/btw") ? { text: text.slice(4).trim(), command: "btw" } : { text }
        }
        editing={null}
        onEditing={jest.fn()}
        onSent={jest.fn()}
      />
      <Over />
    </>,
  );
const say = (text: string) =>
  act(async () => useDockStore.getState().config?.composer?.onSend(text, []));

beforeAll(() => startI18n());
beforeEach(async () => {
  platform.reset({ [SIDE]: () => ({ answer: "Because of the tilt." }) });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
  talk(["m1", "m2"]);
});

it("answers a question on the side, and leaves the conversation as it is", async () => {
  // Also while an answer is being written.
  await show(true);
  await say("/btw Why south?");
  expect(asked(SIDE)[0].body).toEqual({ leafMessageId: "m2", question: "Why south?" });
  expect(await screen.findByText("Because of the tilt.")).toBeTruthy();
  expect(screen.getByText("Why south?")).toBeTruthy();
  expect(useWorkspace.getState().conversations.c1.messages).toHaveLength(2);
  expect(asked("/inference/runs/u1/start")).toHaveLength(0);

  // It was read: it goes when the conversation goes on.
  await act(async () => talk(["m1", "m2", "m3"]));
  expect(screen.queryByTestId("over")).toBeNull();
});

it("says why it could not answer, and tries again", async () => {
  platform.answers[SIDE] = () => new Refusal(429, "rate_limited");
  await show();
  await say("/btw Why?");
  expect(await screen.findByText("Too many questions. Wait a minute.")).toBeTruthy();
  platform.answers[SIDE] = () => ({ answer: "Now I can." });
  await userEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Now I can.")).toBeTruthy();
  await userEvent.press(screen.getByRole("button", { name: "Close the answer" }));
  expect(screen.queryByTestId("over")).toBeNull();
});

it("does not send a question on the side without its words", async () => {
  await show();
  await say("/btw");
  expect(asked(SIDE)).toHaveLength(0);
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

  it.each([
    ["is recent", 0.5, {}],
    ["is private", 3, { private: true }],
  ])("is not asked for when it %s", async (_why, days, more) => {
    talk(["m1", "m2"], days, more);
    await show();
    await stay();
    expect(asked(RECAP)).toHaveLength(0);
  });

  it("gives way to a question on the side", async () => {
    platform.answers[RECAP] = () => ({ recap: "You were choosing panels." });
    talk(["m1", "m2"], 3);
    await show();
    await stay();
    await say("/btw Why south?");
    await stay();
    expect(screen.getByText("Because of the tilt.")).toBeTruthy();
    expect(screen.queryByText("You were choosing panels.")).toBeNull();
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
