/** What waits over the bar: taken back, sent now, or sent again when it did not get there. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { waitingHeight, WaitingWords } from "@/features/chat/components/WaitingWords";
import { startI18n } from "@/shared/i18n";
import { SessionAnswerSchema, useSession } from "@/shared/session";
import { useQueue, type WaitingWords as Words } from "@/shared/workspace";

import { answer, platform } from "../platform";

jest.mock("expo-secure-store", () => jest.requireActual("../platform").secureStore);

const PATH = "/conversations/u1/c1/queued-messages/q1";
const onBack = jest.fn();
const onNow = jest.fn();

beforeAll(() => startI18n());
beforeEach(async () => {
  jest.clearAllMocks();
  platform.reset({ [PATH]: () => ({}) });
  await useSession.getState().admit(SessionAnswerSchema.parse(answer("1")), "microsoft");
  useSession.getState().open();
});

async function show(...words: Words[]) {
  useQueue.setState({ queues: { c1: words } });
  await render(<WaitingWords conversationId="c1" words={words} onBack={onBack} onNow={onNow} />);
}

it("gives words back to the bar, or sends them now", async () => {
  await show({ id: "q1", text: "And the water?", command: "explain" });
  await fireEvent.press(screen.getByText("Send now"));
  expect(onNow).toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText("Take back: /explain  And the water?"));
  await act(async () => undefined);
  expect(onBack).toHaveBeenCalledWith(expect.objectContaining({ text: "And the water?" }));
});

it("speaks for several at once, and takes no more room than it should", async () => {
  const words = ["a", "b", "c", "d", "e"].map((id) => ({ id, text: id }));
  await show(...words);
  expect(screen.getAllByText("Send now")).toHaveLength(1);
  expect(screen.getByText("5 waiting")).toBeOnTheScreen();
  expect(waitingHeight(words)).toBeLessThan(200);
});

it("says why words did not get there, and offers nothing while they are on their way", async () => {
  await show({ id: "x", text: "Mine", problem: "offline" });
  expect(screen.getByText("No connection to magenticX.")).toBeOnTheScreen();
  expect(screen.queryByText("Send now")).toBeNull();
  await show({ id: "y", text: "Next", sending: true });
  expect(screen.queryByLabelText("Take back: Next")).toBeNull();
});
