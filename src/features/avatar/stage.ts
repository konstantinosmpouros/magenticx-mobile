/**
 * The light around the characters, measured from their pictures: part of the
 * artwork, like the pet's colours, and not of the theme.
 */
export const STAGE = {
  wall: { at: 0.24, color: [188, 183, 202] },
  floor: { at: 0.86, color: [223, 217, 230] },
} as const;

const css = (color: readonly number[]) => `rgb(${color.map(Math.round).join(", ")})`;

export const WALL = css(STAGE.wall.color);
export const FLOOR = css(STAGE.floor.color);

/** The backdrop's colour at a share of the screen's height, so a picture's edge can melt into it unseen. */
export function stageAt(share: number): string {
  const { wall, floor } = STAGE;
  const way = Math.min(Math.max((share - wall.at) / (floor.at - wall.at), 0), 1);
  return css(wall.color.map((part, index) => part + (floor.color[index] - part) * way));
}
