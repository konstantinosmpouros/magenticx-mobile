import { render, screen } from "@testing-library/react-native";

import StartScreen from "@/app/index";
import { startI18n } from "@/shared/i18n";

it("shows the name in words, never a translation key", async () => {
  startI18n();
  await render(<StartScreen />);
  expect(screen.getByRole("header", { name: "magenticX" })).toBeTruthy();
  expect(screen.queryByText(/^app\./)).toBeNull();
});
