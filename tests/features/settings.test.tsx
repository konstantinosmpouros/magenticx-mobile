/** The settings: what is chosen takes effect, and survives a restart. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Keyboard, Text } from "react-native";

import { SettingsSheet } from "@/features/settings/components/SettingsSheet";
import { languageFor, startI18n } from "@/shared/i18n";
import { usePreferences } from "@/shared/preferences";
import { useTheme } from "@/shared/theme/useTheme";
import { usePanels } from "@/shared/ui/panels";

function Mode() {
  return <Text testID="mode">{useTheme().mode}</Text>;
}

it("changes the theme at once, keeps it on the phone, and signs out", async () => {
  startI18n();
  usePanels.getState().openSheet("settings");
  const onSignOut = jest.fn();
  await render(
    <>
      <Mode />
      <SettingsSheet account={{ name: "Maria Lekka", provider: "Oracle" }} onSignOut={onSignOut} />
    </>,
  );
  expect(screen.getByText("Maria Lekka")).toBeTruthy();
  expect(screen.getByText("Signed in with Oracle")).toBeTruthy();
  expect(screen.queryByRole("radio")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Theme" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));
  // Chosen, so the line closes and says it.
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.getByText("Dark")).toBeTruthy();
  expect(screen.getByTestId("mode", { includeHiddenElements: true })).toHaveTextContent("dark");
  await fireEvent.press(screen.getByRole("switch", { name: "Agent memory" }));
  await act(async () => {});
  const kept = JSON.parse((await AsyncStorage.getItem("preferences")) ?? "{}");
  expect(kept.state).toMatchObject({ theme: "dark", agentMemory: false });
  await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  expect(onSignOut).toHaveBeenCalled();
  await act(async () => usePreferences.getState().change({ theme: "system" }));
});

it("shows the chosen language, and ignores one the app does not speak", () => {
  expect(languageFor("el")).toBe("el");
  expect(languageFor("xx")).toBe(languageFor(null));
});

it("still opens when what was kept on the phone cannot be read", async () => {
  await AsyncStorage.setItem("preferences", "{ broken");
  await usePreferences.persist.rehydrate();
  expect(usePreferences.persist.hasHydrated()).toBe(true);
});

it("puts the keyboard away before a panel covers what it writes in", () => {
  const dismiss = jest.spyOn(Keyboard, "dismiss");
  usePanels.getState().openMenu();
  usePanels.getState().openSheet("settings");
  usePanels.getState().closeAll();
  expect(dismiss).toHaveBeenCalledTimes(3);
});
