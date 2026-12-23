/** Where a character stands and how large: the stage and the picture shown before it must agree. */

/** Where it stands: free points above its head and below its feet. */
export type Frame = { top: number; bottom: number };

/** The character's height and width with its arms and signs, in its own units. */
export const TALL = 1.72;
const WIDE = 2.4;

/** As large as the free middle of the screen lets it: points for each of its units. */
export const pointsPerUnit = (
  { width, height }: { width: number; height: number },
  { top, bottom }: Frame,
) => Math.max(40, Math.min(width / WIDE, (height - top - bottom) / TALL));

/**
 * In its square picture: how much of the edge one unit takes, and how high its feet are.
 * Measured on both. The pictures are another drawing of it, a little wider, so they fade
 * into each other and are never swapped.
 */
const PICTURE = { unit: 0.455, feet: 0.113 };

/** The picture, with its feet and its size about where the stage will have them. */
export function pictureAt(screen: { width: number; height: number }, frame: Frame) {
  const edge = pointsPerUnit(screen, frame) / PICTURE.unit;
  return {
    ...{ width: edge, height: edge },
    left: (screen.width - edge) / 2,
    bottom: frame.bottom - edge * PICTURE.feet,
  };
}
