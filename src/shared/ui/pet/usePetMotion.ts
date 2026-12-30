/**
 * The pet's clock. One frame callback on the UI thread moves everything: the
 * time its loops read, the pose easing towards the state's, and the liquid.
 * Nothing here renders React.
 *
 * Each of these numbers makes the views that read it be sent to the phone's side again,
 * so none is written when it did not change, and a calm pet takes every second frame.
 */
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFrameCallback, useSharedValue, type SharedValue } from "react-native-reanimated";

import type { CompanionState } from "@/core";

import { AT_REST, CALM, easePose, hasArrived, poseOf, type PetPose } from "./petMotion";

/** One drawing of the liquid: the numbers its shader takes, by the same names. */
export type LiquidFrame = {
  /** Where the flow is in its loop, in radians. */
  phase: number;
  /** 0 is the still artwork, 1 the full motion. */
  amount: number;
  flow: number;
  swirl: number;
  breath: number;
  dim: number;
  /** When it was drawn, on the pet's clock. */
  at: number;
};

export type PetMotion = {
  time: SharedValue<number>;
  pose: SharedValue<PetPose>;
  liquid: SharedValue<LiquidFrame>;
  /** Reduced motion, or a pet that is held: each state's pose, without its loops. */
  still: boolean;
};

const TAU = Math.PI * 2;
/** Seconds of one loop of the liquid at the idle tempo. */
const LIQUID_PERIOD = 10;
/** The liquid grows out of the still artwork over this long. */
const RAMP_SECONDS = 1.2;
/** The liquid is slow: 30 drawings a second look the same as 120 and cost far less. */
const LIQUID_STEP = 1 / 30 - 0.004;
/** Calm it is slower still, and in the dock no larger than a thumb: half of those look the same. */
const SLOW_LIQUID_STEP = 1 / 15 - 0.004;
/** How often a calm pet moves: each drawing of its liquid falls on one of its moves. */
const CALM_STEP = 1 / 30 - 0.004;
/** After a pause the first frame would be minutes long: never step further than this. */
const MAX_STEP = 0.05;

function liquidOf(pose: PetPose, phase: number, at: number): LiquidFrame {
  "worklet";
  const ramp = Math.min(1, at / RAMP_SECONDS);
  const { flow, swirl, breath, dim } = pose;
  return { phase, amount: ramp * ramp * (3 - 2 * ramp), flow, swirl, breath, dim, at };
}

type PetMotionOptions = {
  /** Reduced motion, or held. */
  still: boolean;
  running: boolean;
  carried: boolean;
  /** Drawn so small that its liquid can hardly be seen. */
  small: boolean;
};

export function usePetMotion(
  state: CompanionState,
  { still, running, carried, small }: PetMotionOptions,
): PetMotion {
  const time = useSharedValue(0);
  const pose = useSharedValue(poseOf(state, carried));
  const velocity = useSharedValue(AT_REST);
  const target = useSharedValue(poseOf(state, carried));
  const liquid = useSharedValue(liquidOf(poseOf(state, carried), 0, 0));
  /** Seconds since the last move. */
  const waited = useSharedValue(0);
  const step = useSharedValue(0);
  const liquidStep = useSharedValue(LIQUID_STEP);

  const loop = useFrameCallback(({ timeSincePreviousFrame }) => {
    const dt = Math.min(MAX_STEP, waited.get() + (timeSincePreviousFrame ?? 0) / 1000);
    const goal = target.get();
    // The very same object: it has arrived, and stays until there is a new goal.
    const resting = pose.get() === goal;
    if (resting && dt < step.get()) {
      waited.set(dt);
      return;
    }
    waited.set(0);
    const now = time.get() + dt;
    time.set(now);
    if (!resting) {
      const next = easePose(pose.get(), velocity.get(), goal, dt);
      const arrived = hasArrived(next.pose, next.velocity, goal);
      pose.set(arrived ? goal : next.pose);
      velocity.set(arrived ? AT_REST : next.velocity);
    }

    const { phase, at } = liquid.get();
    if (now - at < liquidStep.get()) return;
    const flown = ((now - at) * pose.get().speed * TAU) / LIQUID_PERIOD;
    liquid.set(liquidOf(pose.get(), (phase + flown) % TAU, now));
  }, false);

  useEffect(() => {
    loop.setActive(running);
  }, [loop, running]);

  useEffect(() => {
    const calm = CALM.includes(state);
    step.set(calm ? CALM_STEP : 0);
    liquidStep.set(calm || small ? SLOW_LIQUID_STEP : LIQUID_STEP);
  }, [state, small, step, liquidStep]);

  useEffect(() => {
    target.set(poseOf(state, carried));
    if (!still) return;
    // The start of every loop: it would otherwise hold in the middle of a hop.
    time.set(0);
    pose.set(poseOf(state, carried));
    liquid.set(liquidOf(poseOf(state, carried), 0, 0));
  }, [state, still, carried, time, target, pose, liquid]);

  return { time, pose, liquid, still };
}

/** False while the app is in the background, where nobody sees the pet move. */
export function useAppInFront(): boolean {
  const [inFront, setInFront] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) =>
      setInFront(next !== "background"),
    );
    return () => subscription.remove();
  }, []);
  return inFront;
}
