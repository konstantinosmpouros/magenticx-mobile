/**
 * An animated angle as the text a `rotate` takes. Always rounded: a spring that comes to
 * rest leaves angles like 5e-324, and Reanimated's native side cannot read those. On
 * Android the next touch then closed the whole app ("stod: out of range").
 */
export function degrees(angle: number): string {
  "worklet";
  return `${angle.toFixed(3)}deg`;
}
