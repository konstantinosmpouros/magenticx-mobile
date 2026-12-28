/** Where a menu goes: under what was touched, or over it when there is no room, and always on the screen. */
import type { Spot } from "./whereIs";

const GAP = 8;
export const EDGE = 12;

type Room = { width: number; height: number; top: number; bottom: number };

export function placeMenu(spot: Spot, menu: { width: number; height: number }, room: Room) {
  const { width, height, top, bottom } = room;
  // It hangs from the side of the screen that what was touched is closer to.
  const right = spot.x + spot.width / 2 > width / 2;
  const wanted = right ? spot.x + spot.width - menu.width : spot.x;
  const left = Math.min(Math.max(EDGE, wanted), width - EDGE - menu.width);
  const lowest = height - bottom - EDGE - menu.height;
  const under = spot.y + spot.height + GAP;
  const over = spot.y - GAP - menu.height;
  const highest = top + EDGE;
  const below = under <= lowest;
  // Something taller than the screen leaves no room on either side: then it lies on it.
  const y = below ? under : over >= highest ? over : Math.max(highest, lowest);
  return { left, top: y, origin: `${below ? "top" : "bottom"} ${right ? "right" : "left"}` };
}
