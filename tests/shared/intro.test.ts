/** The way into the app: the logo alone first, then everything flows in, once. */
import { act, renderHook } from "@testing-library/react-native";

import { useArrival } from "@/shared/ui/arrival";
import { useIntro } from "@/shared/ui/dock/useIntro";

const mockStill = jest.fn(() => false);
jest.mock("react-native-reanimated", () => ({
  ...jest.requireActual("react-native-reanimated"),
  useReducedMotion: () => mockStill(),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockStill.mockReturnValue(false);
  useArrival.setState({ stage: "logo" });
});
afterEach(() => jest.useRealTimers());

const begin = async (ready: boolean) =>
  renderHook((props: { ready: boolean }) => useIntro(props.ready), { initialProps: { ready } });
const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const stage = () => useArrival.getState().stage;

it("lets go of the logo at once when the first screen is there", async () => {
  const { result } = await begin(true);
  expect(result.current).toBe(true);
  await pass(150);
  expect(result.current).toBe(false);
  expect(stage()).toBe("flow");
});

it("waits with the logo for the first screen", async () => {
  const { result, rerender } = await begin(false);
  await pass(2000);
  expect(result.current).toBe(true);
  await rerender({ ready: true });
  await pass(150);
  expect(result.current).toBe(false);
});

it("never brings the logo back", async () => {
  const { result, rerender } = await begin(true);
  await pass(150);
  await rerender({ ready: false });
  await rerender({ ready: true });
  await pass(2000);
  expect(result.current).toBe(false);
});

it("has no way in with reduced motion", async () => {
  mockStill.mockReturnValue(true);
  await begin(true);
  await pass(1);
  expect(stage()).toBe("here");
});
