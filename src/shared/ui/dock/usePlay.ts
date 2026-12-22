/** Runs the pet's game (play.ts) on the UI thread and tells React only when its mood changes. */
import { useEffect, useState } from "react";
import {
  useAnimatedReaction,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { CompanionState } from "@/core";
import { useAppInFront } from "@/shared/ui/pet";

import { PLAY_MOODS, PLAY_START, playAt, pokedAt } from "./play";

/** After a pause the first frame would be minutes long: never step further than this. */
const MAX_STEP = 0.05;

export function usePlay(active: boolean) {
  const still = useReducedMotion();
  const running = useAppInFront() && active && !still;
  const clock = useSharedValue(0);
  const pose = useSharedValue(PLAY_START);
  const [mood, setMood] = useState<CompanionState>(PLAY_MOODS[0]);

  const loop = useFrameCallback(({ timeSincePreviousFrame }) => {
    const next = clock.get() + Math.min(MAX_STEP, (timeSincePreviousFrame ?? 0) / 1000);
    clock.set(next);
    pose.set(playAt(next));
  }, false);

  useEffect(() => {
    loop.setActive(running);
  }, [loop, running]);

  useAnimatedReaction(
    () => PLAY_MOODS[pose.get().step],
    (now, before) => {
      if (now !== before) scheduleOnRN(setMood, now);
    },
  );

  return { pose, mood, poke: () => clock.set(pokedAt(clock.get())) };
}
