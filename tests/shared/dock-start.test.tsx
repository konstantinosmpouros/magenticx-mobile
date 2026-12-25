/** The dock before any screen has said what it shows. */
import { render } from "@testing-library/react-native";

import { Dock } from "@/shared/ui/dock";
import { useDockStore } from "@/shared/ui/dock/dockStore";

const mockStage = jest.fn((): "mark" | null => "mark");
jest.mock("@/shared/ui/dock/useIntro", () => ({ useIntro: () => mockStage() }));

it("has the logo up already, so the screen behind it is never seen first", async () => {
  expect(useDockStore.getState().config).toBeNull();
  expect((await render(<Dock />)).toJSON()).not.toBeNull();
});

it("shows nothing without an intro", async () => {
  mockStage.mockReturnValue(null);
  expect((await render(<Dock />)).toJSON()).toBeNull();
});
