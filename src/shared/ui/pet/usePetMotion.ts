/**
 * The pet's clock. One frame callback on the UI thread moves everything: the
 * time its loops read, the pose easing towards the state's, and the liquid.
 * Nothing here renders React.
 */
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFrameCallback, useSharedValue, type SharedValue } from "react-native-reanimated";

import type { CompanionState } from "@/core";

import { AT_REST, easePose, poseOf, type PetPose } from "./petMotion";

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
  /** Reduced motion: each state's pose, held. */
  still: boolean;
};

const TAU = Math.PI * 2;
/** Seconds of one loop of the liquid at the idle tempo. */
const LIQUID_PERIOD = 10;
/** The liquid grows out of the still artwork over this long. */
const RAMP_SECONDS = 1.2;
/** The liquid is slow: 30 drawings a second look the same as 120 and cost far less. */
const LIQUID_STEP = 1 / 30 - 0.004;
/** After a pause the first frame would be minutes long: never step further than this. */
const MAX_STEP = 0.05;

function liquidOf(pose: PetPose, phase: number, at: number): LiquidFrame {
  "worklet";
  const ramp = Math.min(1, at / RAMP_SECONDS);
  const { flow, swirl, breath, dim } = pose;
  return { phase, amount: ramp * ramp * (3 - 2 * ramp), flow, swirl, breath, dim, at };
}

export function usePetMotion(
  state: CompanionState,
  still: boolean,
  running: boolean,
  carried: boolean,
): PetMotion {
  const time = useSharedValue(0);
  const pose = useSharedValue(poseOf(state, carried));
  const velocity = useSharedValue(AT_REST);
  const target = useSharedValue(poseOf(state, carried));
  const liquid = useSharedValue(liquidOf(poseOf(state, carried), 0, 0));

  const loop = useFrameCallback(({ timeSincePreviousFrame }) => {
    const dt = Math.min(MAX_STEP, (timeSincePreviousFrame ?? 0) / 1000);
    const now = time.get() + dt;
    const next = easePose(pose.get(), velocity.get(), target.get(), dt);
    time.set(now);
    pose.set(next.pose);
    velocity.set(next.velocity);

    const { phase, at } = liquid.get();
    if (now - at < LIQUID_STEP) return;
    const step = ((now - at) * next.pose.speed * TAU) / LIQUID_PERIOD;
    liquid.set(liquidOf(next.pose, (phase + step) % TAU, now));
  }, false);

  useEffect(() => {
    loop.setActive(running);
  }, [loop, running]);

  useEffect(() => {
    target.set(poseOf(state, carried));
    if (!still) return;
    pose.set(poseOf(state, carried));
    liquid.set(liquidOf(poseOf(state, carried), 0, 0));
  }, [state, still, carried, target, pose, liquid]);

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
