/** How a picture moves under two fingers. Distances are from the middle of the screen. */
export type Zoom = { scale: number; x: number; y: number };

export const MOST = 5;
export const WHOLE: Zoom = { scale: 1, x: 0, y: 0 };

const clamp = (value: number, most: number) => {
  "worklet";
  return Math.min(most, Math.max(-most, value));
};

/** Larger or smaller, with what is under the fingers staying under them. */
export function zoomAt(now: Zoom, scale: number, x: number, y: number): Zoom {
  "worklet";
  const share = scale / now.scale;
  return { scale, x: x - (x - now.x) * share, y: y - (y - now.y) * share };
}

/** Back to where the picture covers the screen, as far as it is large enough to. */
export function settled(now: Zoom, picture: Size, screen: Size): Zoom {
  "worklet";
  const scale = Math.min(MOST, Math.max(1, now.scale));
  return {
    scale,
    x: clamp(now.x, Math.max(0, (picture.width * scale - screen.width) / 2)),
    y: clamp(now.y, Math.max(0, (picture.height * scale - screen.height) / 2)),
  };
}

export type Size = { width: number; height: number };

/** The whole picture, as large as the screen allows. */
export function fitted(picture: Size, screen: Size): Size {
  if (picture.width <= 0 || picture.height <= 0) return screen;
  const share = Math.min(screen.width / picture.width, screen.height / picture.height);
  return { width: picture.width * share, height: picture.height * share };
}
