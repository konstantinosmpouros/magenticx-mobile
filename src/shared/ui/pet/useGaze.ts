/**
 * When the pet blinks and where it looks. Blinks come at uneven intervals, now
 * and then twice, because a blink on a fixed loop reads as mechanical. An idle
 * pet glances around; in every other state it looks at you.
 */
import { useEffect } from "react";
import {
  Easing,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import type { CompanionState } from "@/core";

export type Gaze = {
  /** 0 open, 1 shut. */
  blink: SharedValue<number>;
  /** Where the eyes look, in face units (the face is 100 wide). */
  x: SharedValue<number>;
  y: SharedValue<number>;
};

/** States whose eyes are drawn closed or open by themselves: a blink would fight them. */
const NO_BLINK: readonly CompanionState[] = ["happy", "surprised", "sleeping", "waking"];

/** Mostly ahead, now and then aside. */
const GLANCES = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
  { x: -3.6, y: 0.35 },
  { x: 3.6, y: 0.35 },
  { x: -2.5, y: -1.75 },
  { x: 2.7, y: -1.6 },
  { x: 0.9, y: 2.1 },
];

const LID = { duration: 90, easing: Easing.inOut(Easing.ease) };
const GLANCE = { duration: 280, easing: Easing.bezier(0.22, 1, 0.36, 1) };

const between = (min: number, max: number) => min + Math.random() * (max - min);

export function useGaze(state: CompanionState, running: boolean): Gaze {
  const blink = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  const blinks = running && !NO_BLINK.includes(state);
  useEffect(() => {
    if (!blinks) return;
    let timer: ReturnType<typeof setTimeout>;
    const shut = () => withSequence(withTiming(1, LID), withDelay(40, withTiming(0, LID)));
    const schedule = () => {
      timer = setTimeout(
        () => {
          blink.set(Math.random() < 0.2 ? withSequence(shut(), shut()) : shut());
          schedule();
        },
        between(2600, 6000),
      );
    };
    schedule();
    return () => {
      clearTimeout(timer);
      blink.set(withTiming(0, LID));
    };
  }, [blinks, blink]);

  const wanders = running && state === "idle";
  useEffect(() => {
    if (!wanders) return;
    let timer: ReturnType<typeof setTimeout>;
    const look = (to: { x: number; y: number }) => {
      x.set(withTiming(to.x, GLANCE));
      y.set(withTiming(to.y, GLANCE));
    };
    const wander = () => {
      look(GLANCES[Math.floor(Math.random() * GLANCES.length)]);
      timer = setTimeout(wander, between(1600, 4200));
    };
    timer = setTimeout(wander, between(800, 2000));
    return () => {
      clearTimeout(timer);
      look(GLANCES[0]);
    };
  }, [wanders, x, y]);

  return { blink, x, y };
}
