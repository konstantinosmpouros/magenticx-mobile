/** The way into the app: the logo first, then what the first screen holds. */
import { act, renderHook } from "@testing-library/react-native";

import type { DockShape } from "@/shared/ui/dock/geometry";
import { useIntro } from "@/shared/ui/dock/useIntro";

const mockStill = jest.fn(() => false);
jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => mockStill() }));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const begin = async (first?: DockShape) =>
  renderHook(({ shape }: { shape?: DockShape }) => useIntro(shape), {
    initialProps: { shape: first },
  });
const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

it("lays the magnet down closed before it opens at sign-in", async () => {
  const { result } = await begin("play");
  expect(result.current).toBe("mark");
  await pass(300);
  expect(result.current).toBe("bar");
  await pass(700);
  expect(result.current).toBeNull();
});

it("opens straight into home, and never comes back", async () => {
  const { result, rerender } = await begin("field");
  await pass(300);
  expect(result.current).toBeNull();
  await rerender({ shape: "play" });
  await pass(2000);
  expect(result.current).toBeNull();
});

it("waits with the logo for the first screen", async () => {
  const { result, rerender } = await begin();
  await pass(2000);
  expect(result.current).toBe("mark");
  await rerender({ shape: "field" });
  await pass(300);
  expect(result.current).toBeNull();
});

it("is not there with reduced motion", async () => {
  mockStill.mockReturnValueOnce(true);
  expect((await begin("play")).result.current).toBeNull();
});
