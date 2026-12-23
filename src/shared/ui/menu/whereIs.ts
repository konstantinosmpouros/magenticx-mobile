/** Where something is on the screen. */
import type { ViewInstance } from "react-native";

/** On the screen, in points. */
export type Spot = { x: number; y: number; width: number; height: number };

/** A view in the corner of the screen. Android counts from under the status bar on some phones, and from here one can tell. */
export const corner: { current: ViewInstance | null } = { current: null };

export function whereIs(touched: ViewInstance | null, tell: (spot: Spot) => void): void {
  touched?.measureInWindow((x, y, width, height) => {
    const from = (left = 0, top = 0) => tell({ x: x - left, y: y - top, width, height });
    if (corner.current) corner.current.measureInWindow(from);
    else from();
  });
}
