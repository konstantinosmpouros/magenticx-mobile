/** The app's list of characters and the stage's own must agree: they live in two bundles. */
import { CHARACTERS, characterOf } from "@/features/avatar/characters";

import { CHARACTERS as onStage, FLUFFS } from "../../stage/engine/fluffs";

it("offers the same characters and coats, in the same order, as the stage paints", () => {
  expect(CHARACTERS.map(({ id, coat }) => [id, coat])).toEqual(
    onStage.map((id) => [id, FLUFFS[id].coat]),
  );
});

it("shows the first one where an earlier version kept another", () => {
  expect(characterOf("nubo")).toBe(CHARACTERS[0]);
});
