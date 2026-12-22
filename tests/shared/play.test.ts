import { PLAY_SECONDS, playAt, pokedAt } from "@/shared/ui/dock/play";

const FRAME = 1 / 60;

it("plays without a jump cut, also from the end back to the start", () => {
  for (let time = 0; time < PLAY_SECONDS * 2; time += FRAME) {
    const now = playAt(time);
    const next = playAt(time + FRAME);
    expect(Math.abs(next.x - now.x)).toBeLessThan(0.08);
    expect(Math.abs(next.y - now.y)).toBeLessThan(0.16);
    // A whole turn is the same picture.
    const turned = Math.abs(next.turn - now.turn) % 360;
    expect(Math.min(turned, 360 - turned)).toBeLessThan(12);
  }
});

it("stays in reach: near the screen, never above the room there is", () => {
  for (let time = 0; time < PLAY_SECONDS; time += FRAME) {
    const { x, y } = playAt(time);
    expect(Math.abs(x)).toBeLessThanOrEqual(1.5);
    expect(y).toBeGreaterThanOrEqual(-0.5);
    expect(y).toBeLessThanOrEqual(1.75);
  }
});

it("jumps when it is tapped at rest, and is not cut short in the air", () => {
  expect(playAt(pokedAt(0.3) + 0.5).y).toBeGreaterThan(1.5);
  expect(pokedAt(1.2)).toBe(1.2);
});
