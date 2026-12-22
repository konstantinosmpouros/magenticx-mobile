/**
 * What the pet gets up to while it waits at sign-in: it plays on the two pills.
 *
 * It hops from one to the other, turns over in the air, rolls to the edges of the
 * screen, hides behind the pills and peeks out. The pills give under it, so the
 * game keeps pointing at the two things to press. One score, read by a clock on
 * the UI thread; the design preview plays the same file.
 */
import type { CompanionState } from "@/core";

type Step = {
  kind: "rest" | "hop" | "roll" | "hide" | "peek" | "pop";
  seconds: number;
  /** Where it ends: -1 on the left pill, 0 in the middle, 1 on the right pill. */
  x: number;
  /** How high it goes, in bodies. */
  up?: number;
  /** Full turns in the air. */
  spin?: number;
  mood: CompanionState;
};

const SCORE: Step[] = [
  { kind: "rest", seconds: 0.9, x: 0, mood: "idle" },
  { kind: "hop", seconds: 0.62, x: -1, up: 0.75, mood: "happy" },
  { kind: "hop", seconds: 0.4, x: -1, up: 0.3, mood: "happy" },
  { kind: "hop", seconds: 0.78, x: 1, up: 1.15, mood: "surprised" },
  { kind: "hop", seconds: 0.4, x: 1, up: 0.3, mood: "happy" },
  { kind: "hop", seconds: 0.6, x: 0, up: 0.7, mood: "happy" },
  { kind: "rest", seconds: 1.3, x: 0, mood: "listening" },
  { kind: "hop", seconds: 1.05, x: 0, up: 1.7, spin: 1, mood: "surprised" },
  { kind: "rest", seconds: 0.9, x: 0, mood: "happy" },
  { kind: "roll", seconds: 0.9, x: -1.5, mood: "idle" },
  { kind: "roll", seconds: 1.5, x: 1.5, mood: "happy" },
  { kind: "roll", seconds: 0.9, x: 0, mood: "idle" },
  { kind: "rest", seconds: 0.7, x: 0, mood: "idle" },
  { kind: "hide", seconds: 0.45, x: 0, mood: "idle" },
  { kind: "peek", seconds: 1.6, x: 0, mood: "listening" },
  { kind: "pop", seconds: 0.7, x: 0, up: 0.9, mood: "happy" },
  { kind: "rest", seconds: 1, x: 0, mood: "happy" },
];

const STARTS = SCORE.map((_, index) =>
  SCORE.slice(0, index).reduce((sum, step) => sum + step.seconds, 0),
);
export const PLAY_SECONDS = SCORE.reduce((sum, step) => sum + step.seconds, 0);
export const PLAY_MOODS = SCORE.map((step) => step.mood);
/** The big jump: what a tap on the pet asks for. */
const JUMP = SCORE.findIndex((step) => step.spin);

/** How far it sinks behind the pills, in bodies: only the eyes stay out. */
const HIDDEN = 0.45;
/** Degrees it turns while rolling one pill further. */
const ROLL = 75;
/** Seconds of crouching before a jump. */
const CROUCH = 0.2;

export type PlayPose = {
  /** From the middle, in the distance to a pill's centre. */
  x: number;
  /** Above the pills, in bodies. */
  y: number;
  turn: number;
  /** Taller (above 0) or flatter (below 0) than itself. */
  stretch: number;
  /** How far each pill gives, in points. */
  dipLeft: number;
  dipRight: number;
  step: number;
};

export const PLAY_START: PlayPose = {
  x: 0,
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
  const after = SCORE[(index + 1) % SCORE.length];
  const p = Math.min(1, age / step.seconds);
  const up = step.up ?? 0;
  const arc = up * 4 * p * (1 - p);

  let x = step.x;
  let y = 0;
  let turn = 0;
  let stretch = 0;
  if (step.kind === "hop") {
    x = before.x + (step.x - before.x) * p;
    y = arc;
    turn = (step.spin ?? 0) * 360 * smooth(p) + (step.x - before.x) * 9 * Math.sin(p * Math.PI);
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
  } else if (step.kind === "pop") {
    y = -HIDDEN * (1 - p) + arc;
    stretch = 0.12 * Math.abs(1 - 2 * p);
  } else {
    turn = 4 * Math.sin(p * Math.PI * 2);
    const left = step.seconds - age;
    if (after.kind === "hop" && left < CROUCH) stretch = -0.16 * smooth(1 - left / CROUCH);
  }

  let dipLeft = 0;
  let dipRight = 0;
  const landed = before.kind === "hop" || before.kind === "pop";
  if (landed) {
    const force = Math.min(1, before.up ?? 0);
    stretch -= 0.2 * force * Math.exp(-9 * age) * Math.cos(24 * age);
    const dip = 9 * force * Math.exp(-7 * age) * Math.cos(18 * age);
    dipLeft = before.x < 0 ? dip : before.x === 0 ? dip * 0.6 : 0;
    dipRight = before.x > 0 ? dip : before.x === 0 ? dip * 0.6 : 0;
  }
  return { x, y, turn, stretch, dipLeft, dipRight, step: index };
}

/** Tapped while it sits in the middle, it jumps at once. Anywhere else the game goes on. */
export function pokedAt(time: number): number {
  "worklet";
  const { index } = stepAt(time);
  return SCORE[index].kind === "rest" ? STARTS[JUMP] : time;
}
