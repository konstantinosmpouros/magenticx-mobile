import {
  actionRects,
  CAPTION,
  DOCK_HEIGHT,
  dockTop,
  frameFor,
  halfPath,
  insetUnderKeyboard,
  mixFrames,
  type DockShape,
} from "@/shared/ui/dock/geometry";

const PHONES = [
  { width: 320, height: 568, insetTop: 20, insetBottom: 0 },
  { width: 393, height: 852, insetTop: 59, insetBottom: 34 },
  { width: 440, height: 956, insetTop: 62, insetBottom: 34 },
];
const SPOT = { x: 200, y: 400, size: 80 };
const SHAPES: DockShape[] = ["bar", "composer", "open", "away", "play", "field", "call", "inside"];

it("draws a complete outline at every moment of every change of shape", () => {
  for (const phone of PHONES)
    for (const from of SHAPES)
      for (const to of SHAPES)
        for (let step = 0; step <= 20; step++) {
          const frame = mixFrames(
            frameFor(from, phone, SPOT),
            frameFor(to, phone, SPOT),
            step / 20,
          );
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

it("lays the field from edge to edge, with nothing left of the other side", () => {
  for (const phone of PHONES) {
    const field = frameFor("field", phone);
    const { left, right } = actionRects(field);
    expect(left.left + left.width).toBeCloseTo(field.right);
    expect(right.width).toBe(0);
    expect(halfPath(field, "right")).toBe("M0 0Z");
    expect(field.petY + field.petSize * 0.35).toBeLessThan(field.topL);
  }
});

it("sends the pet to the spot the screen gives, and hides it there", () => {
  expect(frameFor("inside", PHONES[1], SPOT)).toMatchObject({
    petX: 200,
    petY: 400,
    petSize: 80,
    hidden: 1,
  });
});

it("leaves the same gap above an open keyboard on every phone", () => {
  const keyboard = 300;
  const gaps = [0, 24, 34].map((insetBottom) => {
    const height = 852;
    const bottom = dockTop({ height, insetBottom }) + DOCK_HEIGHT;
    return height - keyboard - (bottom - keyboard + insetUnderKeyboard(insetBottom));
  });
  expect(gaps).toEqual([14, 14, 14]);
});

it("gives a call two circles in the middle, with room for a word under them", () => {
  for (const phone of PHONES) {
    const frame = frameFor("call", phone);
    const { left, right } = actionRects(frame);
    expect([left.width, right.width]).toEqual([DOCK_HEIGHT, DOCK_HEIGHT]);
    expect((left.left + right.left + right.width) / 2).toBeCloseTo(phone.width / 2);
    expect(phone.height - phone.insetBottom - frame.bottom).toBeGreaterThanOrEqual(CAPTION);
    expect(frame.petY + frame.petSize * 0.35).toBeLessThan(frame.topL);
    // Whoever's face is above them, they stay where they are.
    expect(actionRects(frameFor("inside", phone, SPOT))).toEqual({ left, right });
  }
});
