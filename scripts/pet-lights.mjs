/**
 * Draws the pet's two soft lights: the glow around it and the light on the floor.
 *
 *   node scripts/pet-lights.mjs   writes assets/images/pet-glow.png and pet-floor.png
 *
 * They are pictures and not gradients because of black. A light that fades into black
 * passes through a handful of very dark tones, and a plain gradient turns each of them
 * into a ring. Here every tone is broken into a grain too fine to see, so the eye gets
 * the average and no edge. The colours are PET_COLORS of src/shared/ui/pet/petColors.ts.
 */
import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const VIOLET = [0x7d, 0x37, 0xf9];
const ROYAL = [0x19, 0x40, 0xc8];
const PINK = [0xfe, 0x8a, 0xf4];

/** Opacity goes in steps of this much, of 255, and the grain hides the steps. */
const GRAIN = 4;

/** The same picture every time: a small generator with a fixed seed. */
let seed = 20261222;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 1 → 0 between two distances, with no corner at either end. */
function fall(distance, from, to) {
  const t = Math.min(1, Math.max(0, (distance - from) / (to - from)));
  return 1 - t * t * t * (t * (6 * t - 15) + 10);
}

/** Lay lights over each other. Each is a colour and its opacity. */
function over(lights) {
  let alpha = 0;
  let color = [0, 0, 0];
  for (const [tint, opacity] of lights) {
    const all = opacity + alpha * (1 - opacity);
    if (all === 0) continue;
    color = color.map((c, i) => (tint[i] * opacity + c * alpha * (1 - opacity)) / all);
    alpha = all;
  }
  return [color, alpha];
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const frame = Buffer.alloc(8);
  frame.writeUInt32BE(data.length, 0);
  frame.writeUInt32BE(crc32(body), 4);
  return Buffer.concat([frame.subarray(0, 4), body, frame.subarray(4)]);
}

/** `light(x, y)` gives the colour and opacity at a point, -1..1 both ways from the centre. */
function draw(path, width, height, light) {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  let at = 0;
  for (let y = 0; y < height; y++) {
    rows[at++] = 0;
    for (let x = 0; x < width; x++) {
      const [color, alpha] = light(((x + 0.5) / width) * 2 - 1, ((y + 0.5) / height) * 2 - 1);
      for (const c of color) rows[at++] = Math.round(c);
      rows[at++] = Math.min(255, GRAIN * Math.floor((alpha * 255) / GRAIN + random()));
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const file = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, file);
  console.log(`${path}: ${width}x${height}, ${Math.round(file.length / 1024)} KB`);
}

const image = (name) => new URL(`../assets/images/${name}.png`, import.meta.url);

// 120 of the pet's units across; its body is 70, so it covers the first 35 from the centre.
const GLOW_REACH = 60;
draw(image("pet-glow"), 640, 640, (x, y) => {
  const lights = [
    [VIOLET, 0, 0],
    [ROYAL, 6, -3],
    [PINK, -6, 3],
  ].map(([tint, dx, dy]) => {
    const distance = Math.hypot(x * GLOW_REACH - dx, y * GLOW_REACH - dy);
    return [tint, 0.36 * fall(distance, 24, 53)];
  });
  return over(lights);
});

draw(image("pet-floor"), 400, 80, (x, y) => {
  const distance = Math.hypot(x, y);
  return over([
    [ROYAL, 0.3 * fall(distance, 0, 0.98)],
    [VIOLET, 0.42 * fall(distance, 0, 0.6)],
  ]);
});
