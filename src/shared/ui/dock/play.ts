/**
 * What the pet gets up to while it waits at sign-in.
 *
 * Its home is the middle of the screen, where it floats, circles and turns over.
 * Now and then it drops onto the two pills, hops from one to the other, rolls to
 * the edges, hides behind them, and springs back up. The pills give under it, so
 * the game keeps pointing at the two things to press. One score, read by a clock
 * on the UI thread; the design preview plays the same file.
 */
import type { CompanionState } from "@/core";

type Step = {
  /** In the middle: `float`, `circle`, `twirl`. Down on the pills: `rest`, `hop`, `roll`, `hide`, `peek`. Between: `drop`, `leap`. */
  kind: "float" | "circle" | "twirl" | "drop" | "rest" | "hop" | "roll" | "hide" | "peek" | "leap";
  seconds: number;
  /** Where it ends: -1 on the left pill, 0 in the middle, 1 on the right pill. */
  x: number;
  /** How high a hop goes, in bodies, and how hard it lands. */
  up?: number;
  /** Full turns in the air. */
  spin?: number;
  mood: CompanionState;
};

const SCORE: Step[] = [
  { kind: "float", seconds: 2.4, x: 0, mood: "idle" },
  { kind: "circle", seconds: 1.9, x: 0, mood: "happy" },
  { kind: "float", seconds: 1.4, x: 0, mood: "listening" },
  { kind: "twirl", seconds: 1.1, x: 0, spin: 1, mood: "surprised" },
  { kind: "float", seconds: 1.5, x: 0, mood: "happy" },
  { kind: "drop", seconds: 0.6, x: -1, up: 1, mood: "surprised" },
  { kind: "hop", seconds: 0.42, x: -1, up: 0.3, mood: "happy" },
  { kind: "hop", seconds: 0.78, x: 1, up: 1.15, mood: "happy" },
  { kind: "hop", seconds: 0.42, x: 1, up: 0.3, mood: "happy" },
  { kind: "leap", seconds: 0.95, x: 0, spin: -1, mood: "surprised" },
  { kind: "float", seconds: 2.6, x: 0, mood: "idle" },
  { kind: "circle", seconds: 1.9, x: 0, mood: "happy" },
  { kind: "float", seconds: 1.2, x: 0, mood: "idle" },
  { kind: "drop", seconds: 0.6, x: 0, up: 1, mood: "surprised" },
  { kind: "rest", seconds: 0.5, x: 0, mood: "happy" },
  { kind: "roll", seconds: 0.9, x: -1.5, mood: "idle" },
  { kind: "roll", seconds: 1.5, x: 1.5, mood: "happy" },
  { kind: "roll", seconds: 0.9, x: 0, mood: "idle" },
  { kind: "hide", seconds: 0.45, x: 0, mood: "idle" },
  { kind: "peek", seconds: 1.5, x: 0, mood: "listening" },
  { kind: "leap", seconds: 0.95, x: 0, mood: "happy" },
  { kind: "float", seconds: 1.2, x: 0, mood: "happy" },
];

const STARTS = SCORE.map((_, index) =>
  SCORE.slice(0, index).reduce((sum, step) => sum + step.seconds, 0),
);
export const PLAY_SECONDS = SCORE.reduce((sum, step) => sum + step.seconds, 0);
export const PLAY_MOODS = SCORE.map((step) => step.mood);
/** What a tap on the pet asks for. */
const TWIRL = SCORE.findIndex((step) => step.kind === "twirl");

/** How far it sinks behind the pills, in bodies: only the eyes stay out. */
const HIDDEN = 0.45;
/** Degrees it turns while rolling one pill further. */
const ROLL = 75;

export type PlayPose = {
  /** From the middle, in the distance to a pill's centre. */
  x: number;
  /** 0 down on the pills, 1 at home in the middle of the screen, where it is also larger. */
  rise: number;
  /** On top of that, in bodies. */
  y: number;
  turn: number;
  /** Taller (above 0) or flatter (below 0) than itself. */
  stretch: number;
  /** How far each pill gives, in points. */
  dipLeft: number;
  dipRight: number;
  step: number;
};

/** At home in the middle: also where it stays with reduced motion. */
export const PLAY_START: PlayPose = {
  x: 0,
  rise: 1,
  y: 0,
  turn: 0,
  stretch: 0,
  dipLeft: 0,
  dipRight: 0,
  step: 0,
};

function smooth(p: number) {
  "worklet";
  return p * p * (3 - 2 * p);
}

function stepAt(time: number) {
  "worklet";
  const now = time % PLAY_SECONDS;
  let index = SCORE.length - 1;
  while (index > 0 && now < STARTS[index]) index--;
  return { index, age: now - STARTS[index] };
}

/** Where the pet is `time` seconds into the game. */
export function playAt(time: number): PlayPose {
  "worklet";
  const { index, age } = stepAt(time);
  const step = SCORE[index];
  const before = SCORE[(index + SCORE.length - 1) % SCORE.length];
  const p = Math.min(1, age / step.seconds);
  const up = step.up ?? 0;
  const arc = 4 * p * (1 - p);
  const spun = (step.spin ?? 0) * 360 * smooth(p);

  let x = step.x;
  let rise = 0;
  let y = 0;
  let turn = 0;
  let stretch = 0;
  if (step.kind === "float") {
    rise = 1;
    // Whole swells only, so it enters and leaves at rest.
    const swells = Math.max(1, Math.round(step.seconds / 2));
    y = 0.045 * Math.sin(p * Math.PI * 2 * swells);
    turn = 5 * Math.sin(p * Math.PI * 2);
  } else if (step.kind === "circle") {
    rise = 1;
    const angle = smooth(p) * Math.PI * 2;
    x = 0.55 * Math.sin(angle);
    y = 0.22 * (1 - Math.cos(angle));
    turn = 16 * Math.sin(angle);
  } else if (step.kind === "twirl") {
    rise = 1;
    y = 0.25 * arc;
    turn = spun;
  } else if (step.kind === "drop") {
    x = before.x + (step.x - before.x) * p;
    rise = 1 - p * p;
    stretch = 0.12 * p;
  } else if (step.kind === "leap") {
    // Up fast, a little too far, and down into its place.
    x = before.x + (step.x - before.x) * smooth(p);
    rise = 1 - (1 - p) * (1 - p);
    y = (before.kind === "peek" ? -HIDDEN * (1 - p) * (1 - p) : 0) + 0.25 * p * arc;
    turn = spun;
    stretch = 0.14 * (1 - p) * (1 - p);
  } else if (step.kind === "hop") {
    x = before.x + (step.x - before.x) * p;
    y = up * arc;
    turn = (step.x - before.x) * 9 * Math.sin(p * Math.PI);
    // Longest where it is fastest: leaving and landing.
    stretch = 0.1 * Math.min(1, up) * Math.abs(1 - 2 * p);
  } else if (step.kind === "roll") {
    x = before.x + (step.x - before.x) * smooth(p);
    turn = x * ROLL;
  } else if (step.kind === "hide") {
    y = -HIDDEN * smooth(p);
  } else if (step.kind === "peek") {
    // Up a little, a look to each side, and down again.
    y = -HIDDEN + 0.08 * Math.sin(p * Math.PI);
    turn = 9 * Math.sin(p * Math.PI * 2);
  }

  let dipLeft = 0;
  let dipRight = 0;
  if (before.kind === "hop" || before.kind === "drop") {
    const force = Math.min(1, before.up ?? 0);
    stretch -= 0.2 * force * Math.exp(-9 * age) * Math.cos(24 * age);
    const dip = 9 * force * Math.exp(-7 * age) * Math.cos(18 * age);
    dipLeft = before.x < 0 ? dip : before.x === 0 ? dip * 0.6 : 0;
    dipRight = before.x > 0 ? dip : before.x === 0 ? dip * 0.6 : 0;
  }
  return { x, rise, y, turn, stretch, dipLeft, dipRight, step: index };
}

/** How much larger it is at home than on the pills. */
export function sizeAt(rise: number): number {
  "worklet";
  return 1 + 0.4 * rise;
}

/** Tapped while it floats, it turns over at once. Anywhere else the game goes on. */
export function pokedAt(time: number): number {
  "worklet";
  const { index } = stepAt(time);
  return SCORE[index].kind === "float" ? STARTS[TWIRL] : time;
}
