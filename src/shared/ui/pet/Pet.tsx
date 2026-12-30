/**
 * The magenticX pet: a glass orb with a face that idles, listens, thinks, talks
 * and reacts. The app's own drawing of the platform's companion
 * (agentic_ui/src/shared/ui/companion.tsx), with the same proportions.
 *
 * Built by hand because no ready-made component draws a character: the body is
 * the artwork moved by a shader, the face and the effects are small vector
 * drawings, and one clock on the UI thread moves them all (usePetMotion).
 *
 * It is decoration: screen readers skip it, and what holds it has the label.
 */
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion } from "react-native-reanimated";

import type { CompanionState } from "@/core";

import { LiquidBody } from "./LiquidBody";
import { PetHalo, PetMutedMic, PetShadow, PetSparkles } from "./PetEffects";
import { PetFace } from "./PetFace";
import { degrees } from "../degrees";
import { bodyAt } from "./petMotion";
import { useGaze } from "./useGaze";
import { useAppInFront, usePetMotion } from "./usePetMotion";

export type PetProps = {
  state?: CompanionState;
  /** The edge of its box. The body takes 70% of it, the rest is room to move. */
  size: number;
  /** A soft light in its own colours behind it. It reaches a little past the box. */
  glow?: boolean;
  /** Something else carries it: no floating, hopping or shadow of its own. */
  carried?: boolean;
  /** Nobody sees it, or will not in a moment: it stops, once it has had the time to go. */
  hidden?: boolean;
  /** Shown no larger than a button, whatever its `size`: its liquid is drawn less often. */
  small?: boolean;
  /** It holds its mood without moving: what it stands for is over. */
  held?: boolean;
};

/** The dock takes this long at most to carry the pet out of sight. */
const GONE_MS = 800;

/** True once it is out of sight, false the moment it is on its way back. */
function useGone(hidden: boolean): boolean {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!hidden) return;
    const timer = setTimeout(() => setGone(true), GONE_MS);
    return () => {
      clearTimeout(timer);
      setGone(false);
    };
  }, [hidden]);
  return hidden && gone;
}

export function Pet({
  state = "idle",
  size,
  glow = false,
  carried = false,
  hidden = false,
  small = false,
  held = false,
}: PetProps) {
  const reduced = useReducedMotion();
  const still = reduced || held;
  const gone = useGone(hidden);
  const running = useAppInFront() && !still && !gone;
  const motion = usePetMotion(state, { still, running, carried, small });
  const gaze = useGaze(state, running);

  const unit = size / 100;
  const body = size * 0.7;
  const { time, pose } = motion;
  const move = useAnimatedStyle(() => {
    const { x, y, tilt, scaleX, scaleY } = bodyAt(time.get(), pose.get());
    return {
      transform: [
        { translateX: (x * body) / 100 },
        { translateY: (y * body) / 100 },
        { rotate: degrees(tilt) },
        { scaleX },
        { scaleY },
      ],
    };
  });

  return (
    <View
      style={{ width: size, height: size }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      testID="pet"
    >
      {glow ? <PetHalo unit={unit} motion={motion} /> : null}
      <PetShadow unit={unit} motion={motion} />
      <Animated.View
        style={[
          { position: "absolute", left: 15 * unit, top: 14 * unit, width: body, height: body },
          move,
        ]}
      >
        <LiquidBody size={body} liquid={motion.liquid} />
        <PetFace size={body} motion={motion} gaze={gaze} />
      </Animated.View>
      <PetSparkles unit={unit} motion={motion} />
      <PetMutedMic unit={unit} motion={motion} />
    </View>
  );
}
