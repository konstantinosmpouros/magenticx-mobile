/** Holding to approve: the one guard between a stray touch and something sent. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ReduceMotion, withTiming } from "react-native-reanimated";

import { startI18n } from "@/shared/i18n";
import { DockActionButton } from "@/shared/ui/dock/DockActionButton";

jest.mock("react-native-reanimated", () => {
  const actual = jest.requireActual("react-native-reanimated");
  return { ...actual, __esModule: true, withTiming: jest.fn(actual.withTiming) };
});

it("starts a real timer on touch, even with reduced motion, and never acts on a tap", async () => {
  startI18n();
  const onPress = jest.fn();
  const action = { label: "Approve", icon: "check", hold: true, onPress } as const;
  await render(
    <DockActionButton side={-1} action={action} rect={{ left: 0, width: 150, top: 0 }} />,
  );
  const button = screen.getByRole("button", { name: "Approve" });
  await act(async () => fireEvent(button, "pressIn"));
  expect(jest.mocked(withTiming).mock.calls[0][1]).toMatchObject({
    duration: 800,
    reduceMotion: ReduceMotion.Never,
  });
  await act(async () => fireEvent(button, "pressOut"));
  await act(async () => fireEvent.press(button));
  expect(onPress).not.toHaveBeenCalled();
});

it("lets a screen reader approve with its own deliberate gesture", async () => {
  startI18n();
  const onPress = jest.fn();
  const action = { label: "Approve", icon: "check", hold: true, onPress } as const;
  await render(
    <DockActionButton side={-1} action={action} rect={{ left: 0, width: 150, top: 0 }} />,
  );
  await act(async () => fireEvent(screen.getByRole("button"), "accessibilityTap"));
  expect(onPress).toHaveBeenCalledTimes(1);
});
