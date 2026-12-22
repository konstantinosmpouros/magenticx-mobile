/** The app's list of characters and the stage's own must agree: they live in two bundles. */
import { CHARACTERS } from "@/features/avatar/characters";

// The stage is type-checked by itself, with the browser's own types.
const { readFileSync } = jest.requireActual("node:fs");

it("offers the same characters and colours as the stage paints", () => {
  const code = readFileSync("stage/engine/materials.ts", "utf8");
  const [, list] = /BODY_COLORS = \{([^}]+)\}/.exec(code)!;
  const painted = Object.fromEntries(
    [...list.matchAll(/(\w+): \[([^\]]+)\]/g)].map(([, id, colors]) => [id, colors.match(/#\w+/g)]),
  );
  expect(Object.fromEntries(CHARACTERS.map(({ id, colors }) => [id, [...colors]]))).toEqual(
    painted,
  );
});
