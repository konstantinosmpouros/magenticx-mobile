import {
  actionRects,
  CAPTION,
  DOCK_HEIGHT,
  dockTop,
  frameFor,
  growthFor,
  halfPath,
  haloPath,
  insetUnderKeyboard,
  MODES_HEIGHT,
  underFloor,
  PRINT_HEIGHT,
  standOn,
  fallFrames,
  mixFrames,
  TEXT_LINE,
  type DockShape,
} from "@/shared/ui/dock/geometry";

const PHONES = [
  { width: 320, height: 568, insetTop: 20, insetBottom: 0 },
  { width: 393, height: 852, insetTop: 59, insetBottom: 34 },
  { width: 440, height: 956, insetTop: 62, insetBottom: 34 },
];
const SPOT = { x: 200, y: 400, size: 80 };
const SHAPES: DockShape[] = [
  "bar",
  "composer",
  "open",
  "away",
  "play",
  "field",
  "write",
  "call",
  "inside",
  "down",
  "mark",
];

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
          const sides = (["left", "right"] as const).map((side) => halfPath(frame, side));
          for (const path of [...sides, haloPath(frame)]) {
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
    expect(open.petY + open.petSize * 0.35).toBeLessThan(open.top);
  }
});

it("lays the field from edge to edge, with nothing left of the other side", () => {
  for (const phone of PHONES) {
    const field = frameFor("field", phone);
    const { left, right } = actionRects(field);
    expect(left.left + left.width).toBeCloseTo(field.right);
    expect(right.width).toBe(0);
    expect(halfPath(field, "right")).toBe("M0 0Z");
    expect(field.petY + field.petSize * 0.35).toBeLessThan(field.top);
  }
});

it("holds the pet of a conversation all the way round, and hardly taller than the bar", () => {
  for (const phone of PHONES) {
    const frame = frameFor("composer", phone);
    const { left, right } = actionRects(frame);
    const body = frame.petSize * 0.35;
    expect(frame.petY).toBeCloseTo((frame.top + frame.bottom) / 2);
    expect(frame.halo - body).toBeGreaterThan(9);
    expect(frame.halo - DOCK_HEIGHT / 2).toBeLessThan(9);
    // On the screen, with the field ending before it and nothing on its other side.
    expect(frame.petX + frame.halo).toBeLessThan(phone.width);
    expect(left.left + left.width).toBeLessThan(frame.petX - body);
    expect(left.width).toBeGreaterThan(200);
    expect(right.width).toBe(0);
  }
  expect(haloPath(frameFor("field", PHONES[1]))).toBe("M0 0Z");
});

it("opens for writing upwards, with the controls where they were", () => {
  for (const phone of PHONES)
    for (const shape of ["field", "composer"] as const) {
      const rest = frameFor(shape, phone);
      const write = frameFor("write", phone, undefined, 3 * TEXT_LINE);
      expect(write.bottom).toBe(rest.bottom);
      expect(rest.top - write.top).toBe(growthFor(3 * TEXT_LINE));
      // The pet is the last control, beside the microphone, and both are inside the bar.
      expect(write.petX + 20).toBeLessThan(write.right);
      expect(write.petX - write.side).toBeGreaterThanOrEqual(44);
      expect(actionRects(write).left.width).toBeCloseTo(write.right - write.left);
      expect(haloPath(write)).toBe("M0 0Z");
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

it("goes from the logo to the first screen without the pet leaving the middle", () => {
  for (const phone of PHONES)
    for (const to of [frameFor("play", phone), frameFor("field", phone)]) {
      const from = frameFor("mark", phone);
      expect(fallFrames(from, to, 0).petY).toBeCloseTo(from.petY);
      expect(fallFrames(from, to, 1)).toEqual(mixFrames(from, to, 1));
      const [low, high] = [from.petY, to.petY].sort((a, b) => a - b);
      let size = 0;
      for (let step = 0; step <= 40; step++) {
        const { petX, petY, petSize } = fallFrames(from, to, step / 40);
        expect(petX).toBeCloseTo(phone.width / 2);
        expect(petY).toBeGreaterThanOrEqual(low - 0.01);
        expect(petY).toBeLessThanOrEqual(high + 0.01);
        expect(petSize).toBeGreaterThanOrEqual(size);
        size = petSize;
      }
    }
});

it("has the logo where the splash screen has it", () => {
  for (const phone of PHONES) {
    const { outer, inner, bottom, drop, petX, petY, petSize, ball } = frameFor("mark", phone);
    // The picture is 120 wide: the magnet takes 334 of its 512, and stands in its middle.
    expect(2 * outer).toBeCloseTo((334 / 512) * 120, 0);
    expect(inner / outer).toBeCloseTo(11 / 26);
    expect(bottom + drop - phone.height / 2).toBeCloseTo((20 / 52) * 2 * outer, 1);
    expect([petX, ball]).toEqual([phone.width / 2, 1]);
    // The ball hangs a little out of the legs, as in the logo.
    expect(petY + petSize * 0.35).toBeGreaterThan(bottom + drop);
  }
});

it("leaves the same gap above an open keyboard on every phone", () => {
  const keyboard = 300;
  const gaps = [0, PRINT_HEIGHT, MODES_HEIGHT].flatMap((under) =>
    [0, 24, 34].map((inset) => {
      const height = 852;
      const insetBottom = standOn(inset, under);
      const bottom = dockTop({ height, insetBottom }) + DOCK_HEIGHT;
      return height - keyboard - (bottom - keyboard + insetUnderKeyboard(insetBottom));
    }),
  );
  expect(gaps).toEqual(Array(9).fill(14));
});

it("leaves room for the choice of modes under it", () => {
  for (const { height, insetBottom } of PHONES) {
    const bottom =
      dockTop({ height, insetBottom: standOn(insetBottom, MODES_HEIGHT) }) + DOCK_HEIGHT;
    const modes = height - underFloor(insetBottom) - MODES_HEIGHT;
    expect(modes - bottom).toBeGreaterThanOrEqual(10);
  }
});

it("gives a call two circles in the middle, with room for a word under them", () => {
  for (const phone of PHONES) {
    const frame = frameFor("call", phone);
    const { left, right } = actionRects(frame);
    expect([left.width, right.width]).toEqual([DOCK_HEIGHT, DOCK_HEIGHT]);
    expect((left.left + right.left + right.width) / 2).toBeCloseTo(phone.width / 2);
    expect(phone.height - phone.insetBottom - frame.bottom).toBeGreaterThanOrEqual(CAPTION);
    expect(frame.petY + frame.petSize * 0.35).toBeLessThan(frame.top);
    // Whoever's face is above them, they stay where they are.
    expect(actionRects(frameFor("inside", phone, SPOT))).toEqual({ left, right });
  }
});
