import { PLAY_SECONDS, playAt, pokedAt } from "@/shared/ui/dock/play";

const FRAME = 1 / 60;
const frames = Array.from({ length: Math.round(PLAY_SECONDS / FRAME) }, (_, i) => i * FRAME);

it("plays without a jump cut, also from the end back to the start", () => {
  for (const time of [...frames, PLAY_SECONDS]) {
    const now = playAt(time);
    const next = playAt(time + FRAME);
    expect(Math.abs(next.x - now.x)).toBeLessThan(0.08);
    expect(Math.abs(next.y - now.y)).toBeLessThan(0.16);
    expect(Math.abs(next.rise - now.rise)).toBeLessThan(0.08);
    // A whole turn is the same picture.
    const turned = Math.abs(next.turn - now.turn) % 360;
    expect(Math.min(turned, 360 - turned)).toBeLessThan(13);
  }
});

it("is at home in the middle most of the time, and still visits the buttons", () => {
  const home = frames.filter((time) => playAt(time).rise === 1).length / frames.length;
  expect(home).toBeGreaterThan(0.5);
  expect(playAt(0)).toMatchObject({ x: 0, rise: 1 });
  expect(frames.some((time) => playAt(time).dipLeft > 5)).toBe(true);
  expect(frames.some((time) => playAt(time).dipRight > 2)).toBe(true);
});

it("stays in reach: near the screen, never above the room there is", () => {
  for (const time of frames) {
    const { x, y, rise } = playAt(time);
    expect(Math.abs(x)).toBeLessThanOrEqual(1.5);
    expect(y).toBeGreaterThanOrEqual(-0.5);
    if (rise > 0.9) expect(y).toBeLessThanOrEqual(0.5);
  }
});

it("turns over when tapped at home, and is not cut short on the way down", () => {
  expect(Math.abs(playAt(pokedAt(0.3) + 0.55).turn)).toBeGreaterThan(150);
  const falling = frames.find((time) => playAt(time).rise > 0.3 && playAt(time).rise < 0.7);
  expect(pokedAt(falling ?? 0)).toBe(falling);
});
