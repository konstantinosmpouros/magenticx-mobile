/** A menu and a picture always end up where they can be seen. */
import { placeMenu } from "@/shared/ui/menu/place";
import { fitted, settled, WHOLE, zoomAt } from "@/shared/ui/viewer/zoom";

const ROOM = { width: 393, height: 852, top: 59, bottom: 34 };
const MENU = { width: 236, height: 160 };

it("puts a menu beside what was touched, and never off the screen", () => {
  const under = placeMenu({ x: 200, y: 100, width: 180, height: 50 }, MENU, ROOM);
  expect(under).toMatchObject({ top: 158, left: 144, origin: "top right" });
  const over = placeMenu({ x: 20, y: 700, width: 100, height: 60 }, MENU, ROOM);
  expect(over).toMatchObject({ top: 532, left: 20, origin: "bottom left" });
  // A bubble taller than the screen.
  const on = placeMenu({ x: 60, y: -300, width: 320, height: 1400 }, MENU, ROOM);
  expect(on.top).toBeGreaterThanOrEqual(ROOM.top);
  expect(on.top + MENU.height).toBeLessThanOrEqual(ROOM.height - ROOM.bottom);
});

it("keeps what is under the fingers there, and comes back to rest over the screen", () => {
  const screen = { width: 400, height: 800 };
  const picture = fitted({ width: 2000, height: 1000 }, screen);
  expect(picture).toEqual({ width: 400, height: 200 });
  const near = zoomAt(WHOLE, 3, 100, 50);
  // The spot that was at (100, 50) is still there.
  expect([near.x + 100 * 3, near.y + 50 * 3]).toEqual([100, 50]);
  // Wider than the screen it may move sideways; lower than it, it stays in the middle.
  expect(settled({ scale: 3, x: -900, y: 500 }, picture, screen)).toEqual({
    ...{ scale: 3, x: -400, y: 0 },
  });
  expect(settled({ scale: 0.5, x: 40, y: 40 }, picture, screen)).toEqual(WHOLE);
});
