import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { Markdown } from "@/shared/ui/Markdown";

it("opens web links only: an answer cannot reach into the phone", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  await render(
    <Markdown text={"[site](https://example.com) and [call](tel:112) and [js](javascript:x)"} />,
  );
  for (const name of ["site", "call", "js"]) await fireEvent.press(screen.getByText(name));
  expect(open.mock.calls).toEqual([["https://example.com"]]);
});

it("shows markup in an answer as text", async () => {
  await render(
    <Markdown
      text={"Hi <b onclick='x()'>there</b>\n\n- one\n- **two**\n\n| a | b |\n| - | - |\n| 1 | 2 |"}
    />,
  );
  expect(screen.getByText(/<b onclick='x\(\)'>/)).toBeTruthy();
  for (const text of ["one", "two", "a", "2"]) expect(screen.getByText(text)).toBeTruthy();
});
