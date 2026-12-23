/** The screen stays on for a call that is alive, and may go dark over a forgotten one. */
import { act, renderHook } from "@testing-library/react-native";

import { useVoice, useVoiceSession } from "@/shared/voice";

const mockAwake = new Set<string>();
let mockFocused = true;
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: async (who: string) => void mockAwake.add(who),
  deactivateKeepAwake: async (who: string) => void mockAwake.delete(who),
}));
jest.mock("expo-router", () => ({ useIsFocused: () => mockFocused }));

it("keeps the screen on only while somebody talks or listens", async () => {
  // Only the screen is looked at here, not the call behind it.
  useVoice.setState({ enter: () => () => undefined, release: () => undefined });
  const { rerender, unmount } = await renderHook(() => useVoiceSession());
  const on = async (state: Partial<ReturnType<typeof useVoice.getState>>) => {
    await act(async () => useVoice.setState({ muted: false, problem: null, ...state }));
    return mockAwake.size === 1;
  };
  expect(await on({ phase: "listening" })).toBe(true);
  expect(await on({ phase: "listening", muted: true })).toBe(false);
  expect(await on({ phase: "speaking", muted: true })).toBe(true);
  expect(await on({ phase: "thinking", muted: true })).toBe(true);
  expect(await on({ phase: "waiting" })).toBe(false);
  expect(await on({ phase: "opening", problem: "microphone" })).toBe(false);
  expect(await on({ phase: "listening", problem: "offline" })).toBe(true);
  mockFocused = false;
  await rerender(undefined);
  expect(mockAwake.size).toBe(0);
  mockFocused = true;
  await rerender(undefined);
  expect(mockAwake.size).toBe(1);
  await unmount();
  expect(mockAwake.size).toBe(0);
});
