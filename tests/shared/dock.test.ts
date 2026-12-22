import {
  actionRects,
  frameFor,
  halfPath,
  mixFrames,
  type DockShape,
} from "@/shared/ui/dock/geometry";

const PHONES = [
  { width: 320, height: 568, insetTop: 20, insetBottom: 0 },
  { width: 393, height: 852, insetTop: 59, insetBottom: 34 },
  { width: 440, height: 956, insetTop: 62, insetBottom: 34 },
];
const SHAPES: DockShape[] = ["bar", "composer", "open", "away", "play"];

it("draws a complete outline at every moment of every change of shape", () => {
  for (const phone of PHONES)
    for (const from of SHAPES)
      for (const to of SHAPES)
        for (let step = 0; step <= 20; step++) {
          const frame = mixFrames(frameFor(from, phone), frameFor(to, phone), step / 20);
          for (const side of ["left", "right"] as const) {
            const path = halfPath(frame, side);
            expect(path).toMatch(/^M.*Z$/);
            expect(path).not.toMatch(/NaN|Infinity/);
          }
        }
});

it("keeps the pet and both actions on the screen, and the free pet clear of the controls", () => {
  for (const phone of PHONES) {
    for (const shape of ["bar", "open"] as const) {
      const frame = frameFor(shape, phone);
      const { left, right } = actionRects(frame);
      expect(left.width).toBeGreaterThan(90);
      expect(right.width).toBeGreaterThan(90);
      expect(right.left + right.width).toBeLessThanOrEqual(phone.width);
    }
    const open = frameFor("open", phone);
    // The body fills about 70% of the pet's box, the rest is its glow.
    expect(open.petY + open.petSize * 0.35).toBeLessThan(open.topL);
  }
});
