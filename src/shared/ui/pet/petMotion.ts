/**
 * How the pet holds itself in each state, and the arithmetic that moves it.
 *
 * A state never starts or stops an animation: the loops always run on one clock
 * and a state only sets HOW MUCH of each shows. Every number of the pose eases to
 * the new state's, so a change never jumps, even in the middle of another one.
 */
import type { CompanionState } from "@/core";

/** Lengths are % of the body (its face is 100 wide), angles are degrees, the rest are 0..1. */
const IDLE = {
  // Loops: how far each one moves the body.
  float: 6,
  hop: 0,
  talk: 0,
  jolt: 0,
  breathe: 0.012,
  // The head.
  y: 0,
  tilt: 0,
  scaleX: 1,
  scaleY: 1,
  // The eyes: where they look, their shape, and which drawing of them shows.
  eyesX: 0,
  eyesY: 0,
  eyeScaleX: 1,
  eyeScaleY: 1,
  eyesOpen: 1,
  eyesSmiling: 0,
  eyesClosed: 0,
  drowsy: 0,
  // The rest of the face.
  mouthTalk: 0,
  mouthO: 0,
  mouthSmile: 0,
  mouthFrown: 0,
  mouthZip: 0,
  blush: 0,
  brows: 0,
  // Around and inside the body.
  dim: 0,
  shadow: 1,
  glow: 0.5,
  glowBeat: 0,
  sparkles: 0,
  mic: 0,
  // The liquid: its tempo, and multipliers of its flow and swirl; `breath` is absolute.
  speed: 1,
  flow: 1,
  swirl: 1,
  breath: 0,
};

export type PetPose = typeof IDLE;

const LIQUID_THINKING = { speed: 2, flow: 1.45, swirl: 1.2 };
const LIQUID_SPEAKING = { speed: 2.6, flow: 1.9, swirl: 1.4, breath: 0.03 };
const LIQUID_ASLEEP = { speed: 0.3, flow: 0.45, swirl: 0.4 };

/** Nothing here moves faster than a breath or a slow float: half of the frames look the same. */
export const CALM: readonly CompanionState[] = ["idle", "muted", "sleeping", "sad"];

export const POSES: Record<CompanionState, PetPose> = {
  idle: IDLE,
  listening: {
    ...IDLE,
    ...{ float: 3, y: -1.5, tilt: -5, scaleX: 1.04, scaleY: 1.04 },
    ...{ eyeScaleX: 1.06, eyeScaleY: 1.12, glow: 0.62, glowBeat: 0.08 },
    ...{ speed: 0.85, flow: 0.7, swirl: 2.2 },
  },
  thinking: {
    ...IDLE,
    ...{ float: 4, tilt: 7, eyesX: 3.5, eyesY: -4, eyeScaleX: 0.95, eyeScaleY: 0.72 },
    ...{ glow: 0.6, glowBeat: 0.12 },
    ...LIQUID_THINKING,
  },
  speaking: {
    ...IDLE,
    ...{ float: 2.5, talk: 1, eyeScaleY: 0.94, mouthTalk: 1, glow: 0.66, glowBeat: 0.14 },
    ...LIQUID_SPEAKING,
  },
  happy: {
    ...IDLE,
    ...{ float: 0, hop: 1, eyeScaleY: 0.2, eyesOpen: 0, eyesSmiling: 1, mouthSmile: 1 },
    ...{ blush: 1, sparkles: 1, glow: 0.66, glowBeat: 0.14 },
    ...LIQUID_SPEAKING,
  },
  surprised: {
    ...IDLE,
    ...{ float: 1.5, jolt: 1, y: -2, scaleX: 1.05, scaleY: 1.05 },
    ...{ eyeScaleX: 1.3, eyeScaleY: 0.92, mouthO: 1 },
    ...LIQUID_THINKING,
  },
  sleeping: {
    ...IDLE,
    ...{ float: 0, breathe: 0.035, y: 3, tilt: -4, scaleX: 0.97, scaleY: 0.97 },
    ...{ eyeScaleY: 0.2, eyesOpen: 0, eyesClosed: 1, dim: 1, shadow: 0.5, glow: 0.16 },
    ...LIQUID_ASLEEP,
  },
  waking: {
    ...IDLE,
    ...{ float: 2, breathe: 0.025, scaleX: 0.97, scaleY: 1.04, drowsy: 1 },
    ...{ glow: 0.4, glowBeat: 0.08 },
  },
  muted: { ...IDLE, float: 3, tilt: -2, mouthZip: 1, mic: 1, glow: 0.34 },
  sad: {
    ...IDLE,
    ...{ float: 1.5, breathe: 0.02, y: 3.5, tilt: -5, scaleX: 0.96, scaleY: 0.96 },
    ...{ eyesY: 2.5, eyeScaleX: 0.92, eyeScaleY: 0.72, mouthFrown: 1, brows: 1 },
    ...{ dim: 1, shadow: 0.5, glow: 0.2 },
    ...LIQUID_ASLEEP,
  },
};

/** The pose of a state, without the moves of its own when something else carries it. */
export function poseOf(state: CompanionState, carried: boolean): PetPose {
  const pose = POSES[state];
  return carried ? { ...pose, float: 0, hop: 0, jolt: 0, shadow: 0 } : pose;
}

const KEYS = Object.keys(IDLE) as (keyof PetPose)[];
/** Everything at rest: the starting speed of each number of the pose. */
export const AT_REST = Object.fromEntries(KEYS.map((key) => [key, 0])) as PetPose;

/** These drift to their new value instead of springing: a liquid has no snap. */
const DRIFTING: readonly (keyof PetPose)[] = ["speed", "flow", "swirl", "breath", "dim", "glow"];
const DRIFT_RATE = 2.5;
/** A spring that settles in about half a second with a slight overshoot, like a head with weight. */
const STIFFNESS = 190;
const DAMPING = 21;

/** One step of `dt` seconds from the current pose towards the target. */
export function easePose(pose: PetPose, velocity: PetPose, target: PetPose, dt: number) {
  "worklet";
  const nextPose = { ...pose };
  const nextVelocity = { ...velocity };
  for (const key of KEYS) {
    const distance = target[key] - pose[key];
    if (DRIFTING.includes(key)) {
      nextPose[key] = pose[key] + distance * Math.min(1, dt * DRIFT_RATE);
    } else {
      nextVelocity[key] = velocity[key] + (distance * STIFFNESS - velocity[key] * DAMPING) * dt;
      nextPose[key] = pose[key] + nextVelocity[key] * dt;
    }
  }
  return { pose: nextPose, velocity: nextVelocity };
}

/** Nearer than this, and slower than ten times this a second, nobody sees the rest of the way. */
const NEAR = 0.001;

/** The pose has come to where it was going. A spring never does by itself: it only gets nearer. */
export function hasArrived(pose: PetPose, velocity: PetPose, target: PetPose) {
  "worklet";
  for (const key of KEYS) {
    if (Math.abs(target[key] - pose[key]) > NEAR) return false;
    if (Math.abs(velocity[key]) > NEAR * 10) return false;
  }
  return true;
}

/** Where a loop of `period` seconds is now, 0..1. */
export function loopAt(time: number, period: number, delay = 0) {
  "worklet";
  const at = (time - delay) / period;
  return at - Math.floor(at);
}

/** A soft swell, 0 → 1 → 0 over the loop. */
export function wave(progress: number) {
  "worklet";
  return 0.5 - 0.5 * Math.cos(progress * Math.PI * 2);
}

/** A keyframed value: `values[i]` at `stops[i]`, eased in and out between them. */
export function keyframes(progress: number, stops: readonly number[], values: readonly number[]) {
  "worklet";
  for (let i = 1; i < stops.length; i++) {
    if (progress <= stops[i]) {
      const t = (progress - stops[i - 1]) / (stops[i] - stops[i - 1]);
      return values[i - 1] + (values[i] - values[i - 1]) * t * t * (3 - 2 * t);
    }
  }
  return values[values.length - 1];
}

const HOP_STOPS = [0, 0.12, 0.28, 0.45, 0.64, 0.78, 1];
const NOD_STOPS = [0, 0.18, 0.34, 0.55, 0.74, 1];
const JOLT_STOPS = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.4, 1];

/** The hop's height, 0..1: the body rises with it and the shadow shrinks. */
export function hopHeight(time: number) {
  "worklet";
  return keyframes(loopAt(time, 1.1), HOP_STOPS, [0, 0, 0.64, 1, 0, 0, 0]);
}

/** The whole body's move at this moment, in % of its size, degrees and scale. */
export function bodyAt(time: number, pose: PetPose) {
  "worklet";
  // A hop with squash and stretch: crouch, spring up, land, settle.
  const hop = loopAt(time, 1.1);
  const hopX = 1 + pose.hop * keyframes(hop, HOP_STOPS, [0, 0.07, -0.05, 0, 0.08, -0.02, 0]);
  const hopY = 1 + pose.hop * keyframes(hop, HOP_STOPS, [0, -0.07, 0.06, 0, -0.08, 0.02, 0]);
  // Nods while talking: uneven, so they read as syllables and not as a metronome.
  const nod = pose.talk * keyframes(loopAt(time, 1.3), NOD_STOPS, [0, 1.6, 0.4, 2, 0.6, 0]);
  // A startle: a quick jump and a tremble, then still until the next one.
  const jolt = loopAt(time, 2.6);
  const breath = pose.breathe * wave(loopAt(time, 4.8));

  const lift =
    pose.float * wave(loopAt(time, 3.6)) +
    pose.hop * 14 * hopHeight(time) +
    pose.jolt * keyframes(jolt, JOLT_STOPS, [0, 6, 0, 0, 0, 0, 0, 0]) +
    nod;
  return {
    x: pose.jolt * keyframes(jolt, JOLT_STOPS, [0, 0, -1.5, 1.5, -1, 0.6, 0, 0]),
    // Squash and breath keep the feet on the ground: they push the centre by half of what they add.
    y: pose.y - lift + 50 * (1 - hopY) - 52 * breath,
    tilt: pose.tilt,
    scaleX: pose.scaleX * hopX * (1 + breath) * (1 - 0.007 * nod),
    scaleY: pose.scaleY * hopY * (1 + 1.3 * breath) * (1 + 0.01 * nod),
  };
}
